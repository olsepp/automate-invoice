<script lang="ts">
	import { ArrowLeft, ChevronRight, CircleCheck } from '@lucide/svelte';
	import { afterNavigate } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import StatusBadge from '#lib/components/StatusBadge.svelte';
	import Badge from '#lib/components/ui/Badge.svelte';
	import Callout from '#lib/components/ui/Callout.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Stat from '#lib/components/ui/Stat.svelte';
	import { quarterOf } from '#lib/emta.ts';
	import { formatDate, formatMoney, formatNumber } from '#lib/format.ts';
	import { readHeader, readLines, readPayments } from '#lib/invoice-details.ts';
	import {
		flowSearch,
		isoDate,
		parsePeriod,
		parseStep,
		periodLabel,
		quarterLabel
	} from '#lib/period.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const today = isoDate();

	const details = $derived(readHeader(data.invoice.Header));
	const lines = $derived(readLines(data.invoice.Lines));
	const payments = $derived(readPayments(data.invoice.Payments));
	const hasMethod = $derived(payments.some((payment) => payment.method));

	// ---------------------------------------------------------------------------------------------
	// Back link: to the main page's period and step, which links into this page pass in the URL.
	// From the list that is step 2 ("arved"), from the file's skipped invoices step 3 ("fail").

	const back = $derived.by(() => {
		const { period, valid } = parsePeriod(page.url, today);
		if (!valid) return { href: resolve('/'), label: 'Arved' };
		const parsed = parseStep(page.url);
		const step = parsed === 'periood' ? 'arved' : parsed;
		return {
			href: resolve(`/${flowSearch(period, step)}`),
			label:
				step === 'fail' ? 'Tagasi faili juurde' : `${periodLabel(period.from, period.to)} arved`
		};
	});

	/** Coming from the list, going back in history keeps its scroll position and cached data. */
	let fromList = $state(false);
	afterNavigate(({ from }) => {
		fromList = from?.route.id === '/';
	});

	function goBack(event: MouseEvent) {
		if (!fromList || event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
		event.preventDefault();
		history.back();
	}

	// ---------------------------------------------------------------------------------------------
	// Formatting. Missing values show as a dash; the raw view below has whatever Merit sent.

	const DASH = '—';
	const money = (value: number | null) =>
		value === null
			? DASH
			: details.currency
				? formatMoney(value, details.currency)
				: formatNumber(value, { minDecimals: 2, maxDecimals: 2 });
	/** Table amounts leave out the currency; the card header names it once. */
	const amount = (value: number | null) =>
		value === null ? DASH : formatNumber(value, { minDecimals: 2, maxDecimals: 2 });
	const quantity = (value: number | null) =>
		value === null ? DASH : formatNumber(value, { maxDecimals: 3 });
	const price = (value: number | null) =>
		value === null ? DASH : formatNumber(value, { minDecimals: 2, maxDecimals: 4 });
	const date = (value: string | null) => (value ? formatDate(value) : DASH);

	const exportQuarter = $derived(details.date ? quarterLabel(quarterOf(details.date)) : null);

	// ---------------------------------------------------------------------------------------------
	// Raw view

	/** Every key that appears in any row, in first-seen order. */
	function columns(rows: Record<string, unknown>[]) {
		return [...new Set(rows.flatMap((row) => Object.keys(row)))];
	}

	/** Merit's raw values, shown as text. Only for the "All fields from Merit" view. */
	function format(value: unknown): string {
		if (value === null || value === undefined || value === '') return DASH;
		if (typeof value === 'number') return value.toString();
		if (typeof value === 'boolean') return value ? 'Yes' : 'No';
		if (typeof value === 'string') return value.replace(/^(\d{4}-\d{2}-\d{2})T00:00:00$/, '$1');
		if (Array.isArray(value)) return value.length ? value.map(format).join('; ') : DASH;
		if (typeof value === 'object') {
			return Object.entries(value)
				.map(([key, v]) => `${key}: ${format(v)}`)
				.join(', ');
		}
		return JSON.stringify(value);
	}

	const rawHeader = $derived(Object.entries(data.invoice.Header ?? {}));
	const rawLines = $derived(data.invoice.Lines ?? []);
	const rawPayments = $derived(data.invoice.Payments ?? []);
</script>

<svelte:head>
	<title>Arve {details.number ?? ''} · Müügiarvete töötleja</title>
</svelte:head>

{#snippet rawTable(title: string, rows: Record<string, unknown>[], empty: string)}
	<section>
		<h3 class="text-sm font-semibold">
			{title} <span class="font-normal text-muted tabular-nums">({rows.length})</span>
		</h3>
		{#if rows.length}
			{@const cols = columns(rows)}
			<div class="mt-2 overflow-x-auto rounded-control border border-border">
				<table class="w-full text-left text-xs whitespace-nowrap">
					<thead class="bg-stone-50 text-muted">
						<tr>
							{#each cols as col (col)}
								<th scope="col" class="px-3 py-2 font-medium">{col}</th>
							{/each}
						</tr>
					</thead>
					<tbody>
						{#each rows as row, i (i)}
							<tr class="border-t border-border">
								{#each cols as col (col)}<td class="px-3 py-2">{format(row[col])}</td>{/each}
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		{:else}
			<p class="mt-2 text-sm text-muted">{empty}</p>
		{/if}
	</section>
{/snippet}

<div class="space-y-6">
	<a
		href={back.href}
		onclick={goBack}
		class="inline-flex items-center gap-1.5 rounded-control text-sm text-muted hover:text-ink"
	>
		<ArrowLeft size={16} />
		{back.label}
	</a>

	<!-- Header -->
	<div class="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
		<div class="min-w-0">
			<h1 class="text-2xl font-semibold tracking-tight">
				Arve {details.number ?? DASH}
			</h1>
			<p class="mt-1 text-sm text-muted">
				{details.customer ?? 'Tundmatu klient'}
				{#if details.regNo}
					· <span class="tabular-nums">{details.regNo}</span>
				{:else}
					· <span class="text-amber-700">registrikood puudub</span>
				{/if}
			</p>
		</div>
		{#if details.paid !== null}
			<StatusBadge paid={details.paid} dueDate={details.dueDate} {today} showDue class="mt-1.5" />
		{/if}
	</div>

	<!-- Key figures -->
	<Card>
		<dl class="grid grid-cols-2 gap-x-6 gap-y-5 sm:grid-cols-4">
			<Stat
				label="Kuupäev"
				value={date(details.date)}
				secondary={details.dueDate ? `Tähtaeg ${formatDate(details.dueDate)}` : undefined}
			/>
			<Stat label="Summa km-ta" value={money(details.net)} />
			<Stat label="Käibemaks" value={money(details.vat)} />
			<Stat label="Kokku" value={money(details.total)} />
		</dl>
	</Card>

	<!-- Export check -->
	{#if data.skipReason}
		<Callout tone="warning" title="Jäetakse e-MTA ekspordist välja">
			<p>{data.skipReason}</p>
		</Callout>
	{:else if exportQuarter}
		<p class="flex items-center gap-2 text-sm text-muted">
			<CircleCheck size={16} class="shrink-0 text-success-700" />
			Kaasatakse perioodi {exportQuarter} e-MTA eksporti.
		</p>
	{/if}

	<!-- Lines -->
	<Card padded={false}>
		{#snippet header()}
			<div class="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
				<h2 class="text-lg font-semibold">
					Read <span class="font-normal text-muted tabular-nums">({lines.length})</span>
				</h2>
				{#if lines.length && details.currency}
					<p class="text-xs text-muted">Summad valuutas {details.currency}</p>
				{/if}
			</div>
		{/snippet}
		{#if lines.length}
			<div class="overflow-x-auto">
				<table class="w-full min-w-[42rem] text-left text-sm">
					<thead class="text-xs text-muted">
						<tr>
							<th scope="col" class="py-2.5 pr-4 pl-5 font-medium sm:pl-6">Artikkel</th>
							<th scope="col" class="px-4 py-2.5 font-medium">Kirjeldus</th>
							<th scope="col" class="px-4 py-2.5 text-right font-medium">Kogus</th>
							<th scope="col" class="px-4 py-2.5 font-medium">Ühik</th>
							<th scope="col" class="px-4 py-2.5 text-right font-medium">Hind</th>
							<th scope="col" class="px-4 py-2.5 text-right font-medium">KM</th>
							<th scope="col" class="py-2.5 pr-5 pl-4 text-right font-medium sm:pr-6">Kokku</th>
						</tr>
					</thead>
					<tbody>
						{#each lines as line, i (i)}
							<tr class="border-t border-border {line.forest ? 'bg-accent-soft' : ''}">
								<td
									class="py-3 pr-4 pl-5 align-top sm:pl-6 {line.forest
										? 'shadow-[inset_3px_0_0_var(--color-accent)]'
										: ''}"
								>
									<div class="font-medium whitespace-nowrap">{line.code ?? DASH}</div>
									{#if line.forest}
										<Badge tone="accent" class="mt-1">Metsamaterjal</Badge>
									{/if}
								</td>
								<td class="min-w-40 px-4 py-3 align-top">{line.description ?? DASH}</td>
								<td class="px-4 py-3 text-right align-top whitespace-nowrap tabular-nums">
									{quantity(line.quantity)}
								</td>
								<td class="px-4 py-3 align-top whitespace-nowrap">{line.unit ?? DASH}</td>
								<td class="px-4 py-3 text-right align-top whitespace-nowrap tabular-nums">
									{price(line.price)}
								</td>
								<td class="px-4 py-3 text-right align-top whitespace-nowrap tabular-nums">
									<div>{amount(line.vat)}</div>
									{#if line.vatPct !== null}
										<div class="text-xs text-muted">{formatNumber(line.vatPct)} %</div>
									{/if}
								</td>
								<td
									class="py-3 pr-5 pl-4 text-right align-top font-medium whitespace-nowrap tabular-nums sm:pr-6"
								>
									{amount(line.total)}
								</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		{:else}
			<p class="px-5 py-6 text-sm text-muted sm:px-6">Arvel pole ridu.</p>
		{/if}
	</Card>

	<!-- Payments -->
	<Card padded={false}>
		{#snippet header()}
			<h2 class="text-lg font-semibold">Maksed</h2>
		{/snippet}
		{#if payments.length}
			<div class="overflow-x-auto">
				<table class="w-full text-left text-sm">
					<thead class="text-xs text-muted">
						<tr>
							<th scope="col" class="py-2.5 pr-4 pl-5 font-medium sm:pl-6">Kuupäev</th>
							<th
								scope="col"
								class="py-2.5 pl-4 text-right font-medium {hasMethod ? 'pr-4' : 'pr-5 sm:pr-6'}"
							>
								Summa
							</th>
							{#if hasMethod}
								<th scope="col" class="py-2.5 pr-5 pl-4 font-medium sm:pr-6">Makseviis</th>
							{/if}
						</tr>
					</thead>
					<tbody>
						{#each payments as payment, i (i)}
							<tr class="border-t border-border">
								<td class="py-3 pr-4 pl-5 whitespace-nowrap tabular-nums sm:pl-6">
									{date(payment.date)}
								</td>
								<td
									class="py-3 pl-4 text-right whitespace-nowrap tabular-nums {hasMethod
										? 'pr-4'
										: 'pr-5 sm:pr-6'}"
								>
									{money(payment.amount)}
								</td>
								{#if hasMethod}
									<td class="py-3 pr-5 pl-4 sm:pr-6">{payment.method ?? DASH}</td>
								{/if}
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		{:else}
			<p class="px-5 py-6 text-sm text-muted sm:px-6">Makseid veel pole.</p>
		{/if}
	</Card>

	<!-- Raw view -->
	<details class="group rounded-card border border-border bg-surface shadow-xs">
		<summary
			class="flex cursor-pointer list-none items-center gap-2 rounded-card px-5 py-4 text-sm font-medium sm:px-6 [&::-webkit-details-marker]:hidden"
		>
			<ChevronRight size={16} class="text-muted transition-transform group-open:rotate-90" />
			All fields from Merit
		</summary>
		<div class="space-y-8 border-t border-border p-5 sm:p-6">
			<section>
				<h3 class="text-sm font-semibold">Header</h3>
				<dl class="mt-2 grid grid-cols-1 gap-x-8 text-xs sm:grid-cols-2">
					{#each rawHeader as [key, value] (key)}
						<div class="flex justify-between gap-4 border-b border-border py-1.5">
							<dt class="text-muted">{key}</dt>
							<dd class="text-right break-all">{format(value)}</dd>
						</div>
					{/each}
				</dl>
			</section>

			{@render rawTable('Lines', rawLines, 'No lines.')}
			{@render rawTable('Payments', rawPayments, 'No payments.')}

			<section>
				<h3 class="text-sm font-semibold">Attachment</h3>
				<p class="mt-2 text-sm text-muted">
					{data.invoice.Attachment?.Filename ?? 'Not requested (AddAttachment is false).'}
				</p>
			</section>
		</div>
	</details>
</div>
