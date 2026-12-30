<script lang="ts">
	import { ChevronDown, ChevronsUpDown, ChevronUp, Search, TriangleAlert, X } from '@lucide/svelte';
	import { resolve } from '$app/paths';
	import { listWarnings } from '#lib/emta.ts';
	import { formatDate, formatNumber } from '#lib/format.ts';
	import type { InvoiceListItem } from '#lib/invoice.ts';
	import {
		DEFAULT_SORT,
		filterInvoices,
		sortInvoices,
		toggleSort,
		type Sort,
		type SortKey
	} from '#lib/invoice-list.ts';
	import { flowSearch, type Period } from '#lib/period.ts';
	import StatusBadge from './StatusBadge.svelte';
	import Skeleton from './ui/Skeleton.svelte';

	type Props = {
		/** Null while the first load runs: shows skeleton rows of the same size. */
		invoices: InvoiceListItem[] | null;
		/** The list's period, passed on to the details links. */
		period: Period;
		/** YYYY-MM-DD, for overdue badges. */
		today: string;
		/** Dims the rows while a newer list loads. */
		stale?: boolean;
	};

	let { invoices, period, today, stale = false }: Props = $props();

	let query = $state('');
	let sort = $state<Sort>(DEFAULT_SORT);

	/** "Ainult hoiatusega": just the invoices that may be left out of the file. */
	let onlyFlagged = $state(false);
	const flaggedCount = $derived(
		invoices ? invoices.filter((invoice) => listWarnings(invoice).length).length : 0
	);
	// The filter goes away with the last flagged invoice (e.g. after fixing them and refreshing).
	const showFlagged = $derived(onlyFlagged && flaggedCount > 0);

	const filtered = $derived.by(() => {
		if (!invoices) return [];
		const found = filterInvoices(invoices, query);
		return showFlagged ? found.filter((invoice) => listWarnings(invoice).length) : found;
	});
	const rows = $derived(sortInvoices(filtered, sort));
	const filtering = $derived(query.trim() !== '' || showFlagged);

	const amount = (value: number, currency: string) =>
		formatNumber(value, { minDecimals: 2, maxDecimals: 2 }) +
		(currency === 'EUR' ? '' : ` ${currency}`);

	function ariaSort(key: SortKey) {
		if (sort.key !== key) return undefined;
		return sort.direction === 'asc' ? 'ascending' : 'descending';
	}
</script>

{#snippet sortHeader(key: SortKey, label: string, align: 'left' | 'right' = 'left')}
	<th
		scope="col"
		aria-sort={ariaSort(key)}
		class="px-4 py-2.5 font-medium first:pl-5 last:pr-5 sm:first:pl-6 sm:last:pr-6 {align ===
		'right'
			? 'text-right'
			: ''}"
	>
		<button
			type="button"
			class="-mx-1 inline-flex items-center gap-1 rounded px-1 hover:text-ink {align === 'right'
				? 'flex-row-reverse'
				: ''}"
			onclick={() => (sort = toggleSort(sort, key))}
		>
			{label}
			{#if sort.key !== key}
				<ChevronsUpDown size={14} class="text-stone-400" />
			{:else if sort.direction === 'asc'}
				<ChevronUp size={14} />
			{:else}
				<ChevronDown size={14} />
			{/if}
		</button>
	</th>
{/snippet}

<div class="flex flex-wrap items-center justify-between gap-3 px-5 pb-4 sm:px-6">
	<div class="flex min-w-0 flex-wrap items-center gap-3">
		<div class="relative w-full sm:w-72">
			<Search
				size={16}
				class="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted"
			/>
			<input
				type="search"
				class="control w-full pl-9 [&::-webkit-search-cancel-button]:hidden"
				placeholder="Otsi klienti või numbrit"
				aria-label="Otsi arveid kliendi või numbri järgi"
				bind:value={query}
				disabled={!invoices}
			/>
			{#if filtering}
				<button
					type="button"
					class="absolute top-1/2 right-2 flex size-6 -translate-y-1/2 items-center justify-center rounded text-muted hover:bg-stone-100 hover:text-ink"
					aria-label="Tühjenda otsing"
					onclick={() => (query = '')}
				>
					<X size={14} />
				</button>
			{/if}
		</div>
		{#if filtering && invoices}
			<p class="text-xs text-muted tabular-nums" aria-live="polite">
				Kuvatakse {formatNumber(rows.length)} / {formatNumber(invoices.length)}
			</p>
		{/if}
	</div>
	{#if flaggedCount}
		<button
			type="button"
			class="inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition-colors {showFlagged
				? 'border-warning-300 bg-warning-50 text-warning-900'
				: 'border-border text-muted hover:bg-stone-50 hover:text-ink'}"
			aria-pressed={showFlagged}
			onclick={() => (onlyFlagged = !showFlagged)}
		>
			<TriangleAlert size={14} class={showFlagged ? 'text-amber-600' : ''} />
			Ainult hoiatusega
			<span class="tabular-nums">({formatNumber(flaggedCount)})</span>
		</button>
	{/if}
</div>

<div class="overflow-x-auto border-t border-border md:overflow-x-visible">
	<table class="w-full min-w-[34rem] text-left text-sm">
		<thead
			class="sticky top-0 z-20 bg-surface text-xs text-muted shadow-[inset_0_-1px_0_var(--color-border)]"
		>
			<tr>
				{@render sortHeader('no', 'Nr')}
				{@render sortHeader('date', 'Kuupäev')}
				{@render sortHeader('customer', 'Klient')}
				<th scope="col" class="hidden px-4 py-2.5 text-right font-medium md:table-cell">Km-ta</th>
				{@render sortHeader('total', 'Kokku', 'right')}
				<th scope="col" class="px-4 py-2.5 pr-5 font-medium sm:pr-6">Staatus</th>
			</tr>
		</thead>
		<tbody class="transition-opacity {stale ? 'opacity-50' : ''}">
			{#if !invoices}
				{#each { length: 6 }, i (i)}
					<tr class="border-t border-border first:border-t-0">
						<td class="py-3 pr-4 pl-5 sm:pl-6"><Skeleton width="3rem" /></td>
						<td class="px-4 py-3"><Skeleton width="5rem" /></td>
						<td class="px-4 py-3">
							<Skeleton width="9rem" height="1.25rem" />
							<Skeleton width="4.5rem" height="1rem" class="mt-0.5" />
						</td>
						<td class="hidden px-4 py-3 md:table-cell">
							<Skeleton width="5rem" class="ml-auto" />
						</td>
						<td class="px-4 py-3"><Skeleton width="5rem" class="ml-auto" /></td>
						<td class="py-3 pr-5 pl-4 sm:pr-6">
							<Skeleton width="3.5rem" height="1.25rem" class="rounded-full" />
						</td>
					</tr>
				{/each}
			{:else if rows.length === 0}
				<tr>
					<td colspan="6" class="px-6 py-10 text-center text-muted">
						{query.trim()
							? `Otsingule „${query.trim()}“ ei vasta ühtegi arvet.`
							: 'Ühtegi arvet ei leitud.'}
					</td>
				</tr>
			{:else}
				{#each rows as invoice (invoice.SIHId)}
					{@const warnings = listWarnings(invoice)}
					{@const regNo = invoice.CustomerRegNo?.trim()}
					<!-- The link's ::after covers the whole row, so the full row is clickable. -->
					<tr class="relative border-t border-border first:border-t-0 hover:bg-stone-50">
						<td class="py-3 pr-4 pl-5 whitespace-nowrap sm:pl-6">
							<a
								href={resolve(`/invoices/[id]${flowSearch(period, 'arved')}`, {
									id: invoice.SIHId
								})}
								class="font-medium after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-accent focus-visible:after:ring-inset"
							>
								{invoice.InvoiceNo}
							</a>
							{#if warnings.length}
								<span
									class="relative z-10 ml-1 inline-flex align-[-2px] text-amber-600"
									title={warnings.join(' ')}
								>
									<TriangleAlert size={14} />
									<span class="sr-only">Võidakse ekspordist välja jätta: {warnings.join(' ')}</span>
								</span>
							{/if}
						</td>
						<td class="px-4 py-3 whitespace-nowrap tabular-nums">
							{formatDate(invoice.DocumentDate)}
						</td>
						<td class="max-w-64 px-4 py-3">
							<div class="truncate">{invoice.CustomerName}</div>
							{#if regNo}
								<div class="text-xs text-muted tabular-nums">{regNo}</div>
							{:else}
								<div class="text-xs text-amber-700">registrikood puudub</div>
							{/if}
						</td>
						<td class="hidden px-4 py-3 text-right whitespace-nowrap tabular-nums md:table-cell">
							{amount(invoice.TotalAmount, invoice.CurrencyCode)}
						</td>
						<td class="px-4 py-3 text-right font-medium whitespace-nowrap tabular-nums">
							{amount(invoice.TotalSum, invoice.CurrencyCode)}
						</td>
						<td class="py-3 pr-5 pl-4 sm:pr-6">
							<StatusBadge
								paid={invoice.Paid}
								dueDate={invoice.DueDate}
								{today}
								class="relative z-10"
							/>
						</td>
					</tr>
				{/each}
			{/if}
		</tbody>
	</table>
</div>
