<script lang="ts">
	import { Inbox, RefreshCw } from '@lucide/svelte';
	import { untrack } from 'svelte';
	import { fade, slide } from 'svelte/transition';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { getJson, isAbortError, toFriendlyError } from '#lib/api.ts';
	import ExportPanel from '#lib/components/ExportPanel.svelte';
	import InvoiceSummary from '#lib/components/InvoiceSummary.svelte';
	import InvoiceTable from '#lib/components/InvoiceTable.svelte';
	import ItemPicker from '#lib/components/ItemPicker.svelte';
	import PeriodPicker from '#lib/components/PeriodPicker.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Callout from '#lib/components/ui/Callout.svelte';
	import ProgressBar from '#lib/components/ui/ProgressBar.svelte';
	import Step from '#lib/components/ui/Step.svelte';
	import type { EmtaExport } from '#lib/emta.ts';
	import type { FriendlyError } from '#lib/errors.ts';
	import type { ExportState } from '#lib/export-state.ts';
	import type { InvoiceListItem } from '#lib/invoice.ts';
	import { clearCachedInvoices, getCachedInvoices, setCachedInvoices } from '#lib/invoice-cache.ts';
	import { summarizeInvoices } from '#lib/invoice-list.ts';
	import { DEFAULT_ITEM, parseItem } from '#lib/item.ts';
	import { motion } from '#lib/motion.ts';
	import {
		isoDate,
		parsePeriod,
		periodKey,
		periodLabel,
		periodSearch,
		samePeriod,
		type Period
	} from '#lib/period.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const today = isoDate();

	// ------------------------------------------------------------------------------------------
	// Period and item: live in the URL, default to the last completed quarter and metsamat.

	const parsed = $derived(parsePeriod(page.url, today));
	const period = $derived(parsed.period);
	const item = $derived(parseItem(page.url));
	/** Changes only when the dates or item do (page.url also changes on hash links). */
	const key = $derived(`${periodKey(period)}|${item}`);
	const label = $derived(periodLabel(period.from, period.to));

	// Invalid or reversed params: show the default and correct the URL.
	$effect(() => {
		if (!parsed.valid && (page.url.searchParams.has('from') || page.url.searchParams.has('to'))) {
			void goto(resolve(`/${periodSearch(parsed.period, item)}`), { replace: true, reset: false });
		}
	});

	function changePeriod(next: Period) {
		if (samePeriod(next, period)) return;
		void goto(resolve(`/${periodSearch(next, item)}`), { reset: false });
	}

	function changeItem(next: string) {
		if (next === item) return;
		void goto(resolve(`/${periodSearch(period, next)}`), { reset: false });
	}

	/** Query string for the API routes; `item` only when it is not the default. */
	const apiSearch = (target: Period, code: string) =>
		new URLSearchParams({ ...target, ...(code === DEFAULT_ITEM ? {} : { item: code }) });

	// ------------------------------------------------------------------------------------------
	// Invoice list: cached per period, and a newer period aborts an older request.

	/** The list for `period`; null until it is loaded the first time. */
	let invoices = $state<InvoiceListItem[] | null>(null);
	// Starts as loading, so the server render shows the skeleton, not an empty step.
	let loading = $state(true);
	let listError = $state<FriendlyError | null>(null);
	let controller: AbortController | null = null;

	async function load(target: Period, code: string, { force = false } = {}) {
		controller?.abort();
		controller = null;

		const cached = force ? null : getCachedInvoices(target, code);
		invoices = cached?.invoices ?? (force ? invoices : null);
		listError = null;
		if (cached?.fresh) {
			loading = false;
			return;
		}

		const request = new AbortController();
		controller = request;
		loading = true;
		try {
			const list = await getJson<InvoiceListItem[]>(
				`/api/invoices?${apiSearch(target, code)}`,
				request.signal
			);
			if (request.signal.aborted) return;
			setCachedInvoices(target, code, list);
			invoices = list;
		} catch (error) {
			if (isAbortError(error) || request.signal.aborted) return;
			listError = toFriendlyError(error);
		} finally {
			if (controller === request) {
				loading = false;
				controller = null;
			}
		}
	}

	function refresh() {
		clearCachedInvoices(period, item);
		void load(period, item, { force: true });
	}

	// Load whenever the period or item changes (also on first visit, with no click).
	$effect(() => {
		void key;
		untrack(() => {
			resetExport();
			void load(period, item);
		});
		return () => controller?.abort();
	});

	const summary = $derived(invoices ? summarizeInvoices(invoices) : null);
	const listStatus = $derived(
		loading
			? `Laen perioodi ${label} arveid…`
			: invoices
				? `Arveid laaditud: ${invoices.length}`
				: ''
	);

	// ------------------------------------------------------------------------------------------
	// Export: only ever runs on an explicit click, since it fetches every invoice from Merit.

	let exportState = $state<ExportState>({ status: 'idle' });
	let exportController: AbortController | null = null;

	function resetExport() {
		exportController?.abort();
		exportController = null;
		exportState = { status: 'idle' };
	}

	async function prepareExport() {
		resetExport();
		const target = period;
		const code = item;
		const request = new AbortController();
		exportController = request;
		exportState = { status: 'preparing' };
		try {
			const result = await getJson<EmtaExport>(
				`/api/export/emta?${apiSearch(target, code)}`,
				request.signal
			);
			if (request.signal.aborted) return;
			exportState = { status: 'done', result };
			// The export read the invoices just now; reload the list so both show the same data.
			clearCachedInvoices(target, code);
			void load(target, code, { force: true });
		} catch (error) {
			if (isAbortError(error) || request.signal.aborted) return;
			exportState = { status: 'error', error: toFriendlyError(error) };
		} finally {
			if (exportController === request) exportController = null;
		}
	}
</script>

<svelte:head>
	<title>Müügiarvete töötleja</title>
</svelte:head>

<div class="space-y-6">
	<div>
		<h1 class="text-2xl font-semibold tracking-tight">Metsamaterjali müük</h1>
		<p class="mt-1 text-muted">
			Meriti müügiarved, millel on valitud artikli rida, e-MTA-le esitamiseks.
		</p>
	</div>

	<Step
		id="period"
		tabindex={-1}
		step={1}
		title="Periood ja artikkel"
		status="done"
		class="scroll-mt-6 focus:outline-none"
	>
		<div class="space-y-5">
			<PeriodPicker {period} {today} onchange={changePeriod} />
			<div class="border-t border-border pt-4">
				<ItemPicker value={item} onchange={changeItem} />
			</div>
		</div>
	</Step>

	<Step
		step={2}
		title="Arved"
		subtitle={label}
		status={invoices && !listError ? 'done' : 'current'}
		padded={false}
	>
		{#snippet aside()}
			<Button variant="ghost" size="sm" icon={RefreshCw} {loading} onclick={refresh}>
				Värskenda
			</Button>
		{/snippet}

		{#if loading && invoices}
			<div class="absolute inset-x-0 top-0 z-30" transition:fade={{ duration: motion(150) }}>
				<ProgressBar label="Arvete uuesti laadimine" />
			</div>
		{/if}
		<p class="sr-only" role="status">{listStatus}</p>

		{#if listError}
			<div class="px-5 pt-5 sm:px-6" transition:slide={{ duration: motion(200) }}>
				<Callout
					tone="danger"
					title="Arvete laadimine Meritist ebaõnnestus."
					details={listError.details}
				>
					{listError.message}
					{#snippet actions()}
						<Button size="sm" icon={RefreshCw} onclick={refresh}>Proovi uuesti</Button>
					{/snippet}
				</Callout>
			</div>
		{/if}

		{#if invoices || loading}
			<div class="px-5 pt-5 pb-5 sm:px-6">
				<InvoiceSummary {summary} />
			</div>
			{#if invoices && invoices.length === 0}
				<div class="flex flex-col items-center gap-2 border-t border-border px-6 py-12 text-center">
					<Inbox size={24} class="text-stone-400" />
					<p class="font-medium">Perioodil {label} pole artikli {item} arveid.</p>
					<p class="text-muted">
						Loetelus on ainult arved, millel on rida artikliga <code>{item}</code>.
					</p>
				</div>
			{:else}
				<InvoiceTable {invoices} {period} {item} {today} stale={loading && !!invoices} />
			{/if}
		{/if}
	</Step>

	<ExportPanel
		{period}
		{item}
		{today}
		declarantCode={data.declarantCode}
		invoiceCount={invoices?.length ?? null}
		progress={exportState}
		onprepare={prepareExport}
		onperiodchange={changePeriod}
	/>
</div>
