<script lang="ts">
	import { ArrowRight, FileCode, Inbox, RefreshCw, RotateCcw } from '@lucide/svelte';
	import { tick, untrack } from 'svelte';
	import { prefersReducedMotion } from 'svelte/motion';
	import { fade, slide } from 'svelte/transition';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { getJson, isAbortError, toFriendlyError } from '#lib/api.ts';
	import ExportProgress from '#lib/components/ExportProgress.svelte';
	import ExportResult from '#lib/components/ExportResult.svelte';
	import InvoiceSummary from '#lib/components/InvoiceSummary.svelte';
	import InvoiceTable from '#lib/components/InvoiceTable.svelte';
	import PeriodPicker from '#lib/components/PeriodPicker.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Callout from '#lib/components/ui/Callout.svelte';
	import ProgressBar from '#lib/components/ui/ProgressBar.svelte';
	import Step, { type StepStatus } from '#lib/components/ui/Step.svelte';
	import { Delayed } from '#lib/delayed.svelte.ts';
	import { quarterOf, type EmtaExport } from '#lib/emta.ts';
	import type { FriendlyError } from '#lib/errors.ts';
	import { clearCachedExport, getCachedExport, setCachedExport } from '#lib/export-cache.ts';
	import type { ExportJob } from '#lib/export-state.ts';
	import { formatDateRange, formatNumber } from '#lib/format.ts';
	import type { InvoiceListItem } from '#lib/invoice.ts';
	import { clearCachedInvoices, getCachedInvoices, setCachedInvoices } from '#lib/invoice-cache.ts';
	import { summarizeInvoices } from '#lib/invoice-list.ts';
	import { motion } from '#lib/motion.ts';
	import {
		FLOW_STEPS,
		flowSearch,
		isoDate,
		parsePeriod,
		parseStep,
		periodKey,
		periodLabel,
		samePeriod,
		sameQuarter,
		type FlowStep,
		type Period
	} from '#lib/period.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const today = isoDate();

	const plural = (n: number, one: string, many: string) =>
		`${formatNumber(n)} ${n === 1 ? one : many}`;

	// ------------------------------------------------------------------------------------------
	// Period and step: both live in the URL (`?from=&to=&step=`), so Back goes back a step and
	// returning from an invoice's details lands on the same step.

	const parsed = $derived(parsePeriod(page.url, today));
	const period = $derived(parsed.period);
	/** Changes only when the dates do (page.url also changes with the step). */
	const key = $derived(periodKey(period));
	const label = $derived(periodLabel(period.from, period.to));
	const inProgress = $derived(sameQuarter(quarterOf(period.from), quarterOf(today)));

	/** Bumped after the export cache changes, since the cache itself isn't reactive. */
	let exportVersion = $state(0);
	const exportResult = $derived.by(() => {
		void exportVersion;
		return getCachedExport(period);
	});

	const urlStep = $derived(parseStep(page.url));
	/** The file isn't in the URL: without a made file (e.g. after a reload), "fail" shows "arved". */
	const step: FlowStep = $derived(urlStep === 'fail' && !exportResult ? 'arved' : urlStep);

	// Invalid params (not exactly one quarter), or a step that can't be shown: correct the URL.
	$effect(() => {
		const hasPeriod = page.url.searchParams.has('from') || page.url.searchParams.has('to');
		if ((!parsed.valid && hasPeriod) || step !== urlStep) {
			void goToStep(step, period, { replace: true });
		}
	});

	function goToStep(next: FlowStep, target = period, { replace = false } = {}) {
		// Focus and scroll are handled below, once the accordion has moved.
		return goto(resolve(`/${flowSearch(target, next)}`), { replace, reset: false });
	}

	function stepStatus(of: FlowStep): StepStatus {
		const index = FLOW_STEPS.indexOf(of);
		const current = FLOW_STEPS.indexOf(step);
		return index < current ? 'done' : index === current ? 'current' : 'locked';
	}

	/** Picking a quarter in step 1 replaces the history entry: Back leaves the step, not a pick. */
	function changePeriod(next: Period) {
		if (samePeriod(next, period)) return;
		clearCachedExport(period);
		exportVersion++;
		void goToStep('periood', next, { replace: true });
	}

	// On a step change: cancel a file being made for another step (Back during it), and move
	// focus to the new step's heading once the accordion has settled.
	let shownStep: FlowStep | null = null;
	$effect(() => {
		const current = step;
		untrack(() => {
			// A failed attempt's error is also dropped once the user moves on.
			if (
				exportJob.status === 'error' ||
				(exportJob.status === 'preparing' && exportJob.step !== current)
			) {
				resetExport();
			}
			if (shownStep !== null && shownStep !== current) void focusStep(current);
			shownStep = current;
		});
	});

	async function focusStep(target: FlowStep) {
		await tick();
		const heading = document.getElementById(`${target}-title`);
		if (!heading) return;
		heading.focus({ preventScroll: true });
		// Wait for the previous step to close, so the heading is where it will stay.
		setTimeout(() => {
			const behavior = prefersReducedMotion.current ? 'auto' : 'smooth';
			heading.scrollIntoView({ behavior, block: 'nearest' });
		}, motion(240));
	}

	// ------------------------------------------------------------------------------------------
	// Invoice list: loaded on entering step 2 (instantly from the cache when it has the period),
	// and a newer period or leaving to step 1 aborts an older request.

	/** The list for `period`; null until it is loaded the first time. */
	let invoices = $state<InvoiceListItem[] | null>(null);
	let loading = $state(false);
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

	/** Reloads the list; a made file for the period may no longer match it, so it goes too. */
	function refresh() {
		clearCachedInvoices(period);
		clearCachedExport(period);
		exportVersion++;
		void load(period, { force: true });
	}

	const needsList = $derived(step !== 'periood');
	$effect(() => {
		void key;
		if (!needsList) return;
		untrack(() => void load(period));
		return () => {
			controller?.abort();
			controller = null;
			loading = false;
		};
	});

	// A new period drops the job for the old one.
	$effect(() => {
		void key;
		untrack(resetExport);
	});

	const summary = $derived(invoices ? summarizeInvoices(invoices) : null);
	/** No list yet and nothing went wrong: the first load is running (or about to). */
	const firstLoad = $derived(invoices === null && !listError);
	/** A reload over a shown list; indicated only if it takes a moment. */
	const reloading = new Delayed(() => loading && invoices !== null);

	// ------------------------------------------------------------------------------------------
	// Making the file: only ever on an explicit click, since it fetches every invoice from Merit.
	// While it runs, the whole flow is locked except Katkesta.

	let exportJob = $state<ExportJob>({ status: 'idle' });
	let exportController: AbortController | null = null;
	const generating = $derived(exportJob.status === 'preparing');

	function resetExport() {
		exportController?.abort();
		exportController = null;
		exportJob = { status: 'idle' };
	}

	async function makeFile() {
		if (!invoices || !data.declarantCode) return;
		resetExport();
		const target = period;
		const startedOn = step;
		const request = new AbortController();
		exportController = request;
		exportJob = { status: 'preparing', step: startedOn, invoiceCount: invoices.length };
		try {
			const result = await getJson<EmtaExport>(
				`/api/export/emta?${new URLSearchParams({ ...target })}`,
				request.signal
			);
			if (request.signal.aborted) return;
			setCachedExport(target, result);
			exportVersion++;
			exportJob = { status: 'idle' };
			if (startedOn !== 'fail') await goToStep('fail', target);
		} catch (error) {
			if (isAbortError(error) || request.signal.aborted) return;
			exportJob = { status: 'error', error: toFriendlyError(error) };
		} finally {
			if (exportController === request) exportController = null;
		}
	}

	// ------------------------------------------------------------------------------------------
	// Screen-reader status for whatever is loading or just finished.

	const liveMessage = $derived.by(() => {
		if (generating) return 'XML-faili koostamine…';
		if (exportJob.status === 'error')
			return `Faili koostamine ebaõnnestus: ${exportJob.error.message}`;
		if (step === 'fail' && exportResult) {
			const { rows, skipped } = exportResult;
			return `XML-fail valmis: ${plural(rows.length, 'tehing', 'tehingut')}${skipped.length ? `, ${plural(skipped.length, 'arve', 'arvet')} välja jäetud` : ''}.`;
		}
		if (loading) return `Laen perioodi ${label} arveid…`;
		if (step === 'arved' && invoices) return `Arveid laaditud: ${formatNumber(invoices.length)}`;
		return '';
	});
</script>

<svelte:head>
	<title>Müügiarvete töötleja</title>
</svelte:head>

<!-- ------------------------------------------------------------------------------------------ -->
<!-- Step 1: Periood -->

{#snippet periodSummary()}
	<span class="font-medium text-ink">{label}</span>
	<span class="mx-1.5" aria-hidden="true">·</span>
	<span class="tabular-nums">{formatDateRange(period.from, period.to)}</span>
{/snippet}

{#snippet periodFooter()}
	<p class="text-muted">
		Laaditakse Meriti müügiarved, millel on rida artikliga <code>metsamat</code>.
	</p>
	<Button variant="primary" icon={ArrowRight} onclick={() => goToStep('arved')}>Jätka</Button>
{/snippet}

<!-- ------------------------------------------------------------------------------------------ -->
<!-- Step 2: Arved -->

{#snippet invoicesSummary()}
	{#if invoices}
		<span class="font-medium text-ink">{plural(invoices.length, 'arve', 'arvet')}</span>
		{#if summary?.flagged}
			<span class="mx-1.5" aria-hidden="true">·</span>
			<span class="text-amber-800">{formatNumber(summary.flagged)} hoiatusega</span>
		{/if}
	{:else}
		Laen arveid…
	{/if}
{/snippet}

{#snippet invoicesAside()}
	<Button variant="ghost" size="sm" icon={RefreshCw} {loading} onclick={refresh}>Värskenda</Button>
{/snippet}

{#snippet invoicesFooter()}
	{#if !data.declarantCode}
		<p class="text-muted">Faili ei saa koostada enne, kui deklarandi kood on seadistatud.</p>
		<Button variant="primary" icon={FileCode} disabled>Koosta XML-fail</Button>
	{:else if invoices && invoices.length === 0}
		<p class="text-muted">Sellel kvartalil pole e-MTA-le midagi esitada.</p>
		<Button icon={RotateCcw} onclick={() => goToStep('periood')}>Vali teine kvartal</Button>
	{:else}
		<p class="text-muted">
			{#if invoices}
				Fail koostatakse {invoices.length === 1
					? '1 arvest'
					: `${formatNumber(invoices.length)} arvest`}.
				{#if inProgress}<span class="text-amber-800">Kvartal on veel käimas.</span>{/if}
			{:else if listError}
				Faili saab koostada, kui arved on laaditud.
			{:else}
				Ootan arveid Meritist…
			{/if}
		</p>
		<Button variant="primary" icon={FileCode} disabled={!invoices || loading} onclick={makeFile}>
			Koosta XML-fail
		</Button>
	{/if}
{/snippet}

<!-- ------------------------------------------------------------------------------------------ -->
<!-- Step 3: Fail -->

{#snippet fileAside()}
	<Button
		variant="ghost"
		size="sm"
		icon={RefreshCw}
		disabled={!invoices || loading}
		onclick={makeFile}
	>
		Koosta uuesti
	</Button>
	<Button variant="ghost" size="sm" icon={RotateCcw} onclick={() => goToStep('periood')}>
		Uus kvartal
	</Button>
{/snippet}

{#snippet exportError(error: FriendlyError)}
	<Callout tone="danger" title="XML-faili koostamine ebaõnnestus." details={error.details}>
		{error.message}
		{#snippet actions()}
			<Button size="sm" icon={RefreshCw} onclick={makeFile}>Proovi uuesti</Button>
		{/snippet}
	</Callout>
{/snippet}

<div class="space-y-8">
	<div>
		<h1 class="text-2xl font-semibold tracking-tight">Metsatehingute teatis</h1>
		<p class="mt-1 text-muted">
			Meriti metsamaterjali müügiarvetest kvartali XML-fail e-MTA-le esitamiseks.
		</p>
	</div>

	<p class="sr-only" role="status">{liveMessage}</p>

	<ol class="space-y-4" aria-label="Sammud">
		<Step
			id="periood"
			step={1}
			title="Periood"
			status={stepStatus('periood')}
			summary={periodSummary}
			onedit={() => goToStep('periood')}
			editDisabled={generating}
			footer={periodFooter}
		>
			<div class="space-y-4">
				<PeriodPicker {period} {today} onchange={changePeriod} />
				{#if inProgress}
					<div transition:slide={{ duration: motion(200) }}>
						<Callout tone="warning">
							{label} pole veel lõppenud. Pärast tänast tehtud müügid sellesse faili ei jõua.
						</Callout>
					</div>
				{/if}
			</div>
		</Step>

		<Step
			id="arved"
			step={2}
			title="Arved"
			subtitle={label}
			status={stepStatus('arved')}
			summary={invoicesSummary}
			hint="Vali kvartal, et näha selle arveid."
			onedit={() => goToStep('arved')}
			editDisabled={generating}
			aside={generating ? undefined : invoicesAside}
			footer={generating ? undefined : invoicesFooter}
			padded={false}
		>
			{#if exportJob.status === 'preparing' && exportJob.step === 'arved'}
				<ExportProgress invoiceCount={exportJob.invoiceCount} {label} oncancel={resetExport} />
			{:else}
				{#if reloading.current}
					<div class="absolute inset-x-0 top-0 z-30" transition:fade={{ duration: motion(150) }}>
						<ProgressBar label="Arvete uuesti laadimine" />
					</div>
				{/if}

				{#if !data.declarantCode || listError || exportJob.status === 'error' || summary?.flagged}
					<div class="space-y-3 px-5 pt-5 sm:px-6">
						{#if !data.declarantCode}
							<Callout tone="warning" title="Eksport pole veel seadistatud">
								Faili koostamiseks lisa oma registrikood faili
								<code class="font-mono text-xs">.env</code> muutujana
								<code class="font-mono text-xs">DECLARANT_CODE</code> ja taaskäivita rakendus.
							</Callout>
						{/if}
						{#if listError}
							<div transition:slide={{ duration: motion(200) }}>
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
						{#if exportJob.status === 'error'}
							<div transition:slide={{ duration: motion(200) }}>
								{@render exportError(exportJob.error)}
							</div>
						{/if}
						{#if summary?.flagged}
							<Callout tone="warning">
								{summary.flagged === 1
									? '1 arve jäetakse failist välja.'
									: `${formatNumber(summary.flagged)} arvet jäetakse failist välja.`}
								Paranda need Meritis ja vajuta „Värskenda“. Hoiatusega arved on tabelis märgitud.
							</Callout>
						{/if}
					</div>
				{/if}

				{#if invoices || firstLoad}
					<div class="p-5 sm:p-6">
						<InvoiceSummary {summary} />
					</div>
					{#if invoices && invoices.length === 0}
						<div
							class="flex flex-col items-center gap-2 border-t border-border px-6 py-14 text-center"
						>
							<Inbox size={24} class="text-stone-400" />
							<p class="font-medium">Kvartalis {label} pole metsamaterjali arveid.</p>
							<p class="text-muted">
								Loetelus on ainult arved, millel on rida artikliga <code>metsamat</code>.
							</p>
						</div>
					{:else}
						<InvoiceTable {invoices} {period} {today} stale={reloading.current} />
					{/if}
				{/if}
			{/if}
		</Step>

		<Step
			id="fail"
			step={3}
			title="XML-fail"
			subtitle={label}
			status={stepStatus('fail')}
			hint="Avaneb, kui fail on koostatud."
			aside={generating ? undefined : fileAside}
			last
		>
			{#if exportJob.status === 'preparing' && exportJob.step === 'fail'}
				<ExportProgress invoiceCount={exportJob.invoiceCount} {label} oncancel={resetExport} />
			{:else if exportResult}
				<div class="space-y-5">
					{#if exportJob.status === 'error'}
						<div transition:slide={{ duration: motion(200) }}>
							{@render exportError(exportJob.error)}
						</div>
					{/if}
					{#if inProgress}
						<Callout tone="warning">
							{label} pole veel lõppenud. Pärast tänast tehtud müügid sellesse faili ei jõua.
						</Callout>
					{/if}
					<ExportResult result={exportResult} {period} onregenerate={makeFile} />
				</div>
			{/if}
		</Step>
	</ol>
</div>
