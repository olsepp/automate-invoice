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
	// Period: lives in the URL, defaults to the last completed quarter.

	const parsed = $derived(parsePeriod(page.url, today));
	const period = $derived(parsed.period);
	/** Changes only when the dates do (page.url also changes on hash links). */
	const key = $derived(periodKey(period));
	const label = $derived(periodLabel(period.from, period.to));

	// Invalid or reversed params: show the default and correct the URL.
	$effect(() => {
		if (!parsed.valid && (page.url.searchParams.has('from') || page.url.searchParams.has('to'))) {
			void goto(resolve(`/${periodSearch(parsed.period)}`), { replace: true, reset: false });
		}
	});

	function changePeriod(next: Period) {
		if (samePeriod(next, period)) return;
		void goto(resolve(`/${periodSearch(next)}`), { reset: false });
	}

	// ------------------------------------------------------------------------------------------
	// Invoice list: cached per period, and a newer period aborts an older request.

	/** The list for `period`; null until it is loaded the first time. */
	let invoices = $state<InvoiceListItem[] | null>(null);
	// Starts as loading, so the server render shows the skeleton, not an empty step.
	let loading = $state(true);
	let listError = $state<FriendlyError | null>(null);
	let controller: AbortController | null = null;

	async function load(target: Period, { force = false } = {}) {
		controller?.abort();
		controller = null;

		const cached = force ? null : getCachedInvoices(target);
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
				`/api/invoices?${new URLSearchParams({ ...target })}`,
				request.signal
			);
			if (request.signal.aborted) return;
			setCachedInvoices(target, list);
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
		clearCachedInvoices(period);
		void load(period, { force: true });
	}

	// Load whenever the period changes (also on first visit, with no click).
	$effect(() => {
		void key;
		untrack(() => {
			resetExport();
			void load(period);
		});
		return () => controller?.abort();
	});

	const summary = $derived(invoices ? summarizeInvoices(invoices) : null);
	const listStatus = $derived(
		loading
			? `Loading invoices for ${label}…`
			: invoices
				? `Loaded ${invoices.length} invoices`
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
		const request = new AbortController();
		exportController = request;
		exportState = { status: 'preparing' };
		try {
			const result = await getJson<EmtaExport>(
				`/api/export/emta?${new URLSearchParams({ ...target })}`,
				request.signal
			);
			if (request.signal.aborted) return;
			exportState = { status: 'done', result };
			// The export read the invoices just now; reload the list so both show the same data.
			clearCachedInvoices(target);
			void load(target, { force: true });
		} catch (error) {
			if (isAbortError(error) || request.signal.aborted) return;
			exportState = { status: 'error', error: toFriendlyError(error) };
		} finally {
			if (exportController === request) exportController = null;
		}
	}
</script>

<svelte:head>
	<title>Sales invoice processor</title>
</svelte:head>

<div class="space-y-6">
	<div>
		<h1 class="text-2xl font-semibold tracking-tight">Forest material sales</h1>
		<p class="mt-1 text-muted">Sales invoices in Merit with a metsamat line, exported for e-MTA.</p>
	</div>

	<Step
		id="period"
		tabindex={-1}
		step={1}
		title="Period"
		status="done"
		class="scroll-mt-6 focus:outline-none"
	>
		<PeriodPicker {period} {today} onchange={changePeriod} />
	</Step>

	<Step
		step={2}
		title="Invoices"
		subtitle={label}
		status={invoices && !listError ? 'done' : 'current'}
		padded={false}
	>
		{#snippet aside()}
			<Button variant="ghost" size="sm" icon={RefreshCw} {loading} onclick={refresh}>
				Refresh
			</Button>
		{/snippet}

		{#if loading && invoices}
			<div class="absolute inset-x-0 top-0 z-30" transition:fade={{ duration: motion(150) }}>
				<ProgressBar label="Reloading invoices" />
			</div>
		{/if}
		<p class="sr-only" role="status">{listStatus}</p>

		{#if listError}
			<div class="px-5 pt-5 sm:px-6" transition:slide={{ duration: motion(200) }}>
				<Callout
					tone="danger"
					title="Couldn't load invoices from Merit."
					details={listError.details}
				>
					{listError.message}
					{#snippet actions()}
						<Button size="sm" icon={RefreshCw} onclick={refresh}>Try again</Button>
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
					<p class="font-medium">No forest material invoices in {label}.</p>
					<p class="text-muted">
						Only invoices with a line for item <code>metsamat</code> are listed.
					</p>
				</div>
			{:else}
				<InvoiceTable {invoices} {period} {today} stale={loading && !!invoices} />
			{/if}
		{/if}
	</Step>

	<ExportPanel
		{period}
		{today}
		declarantCode={data.declarantCode}
		invoiceCount={invoices?.length ?? null}
		progress={exportState}
		onprepare={prepareExport}
		onperiodchange={changePeriod}
	/>
</div>
