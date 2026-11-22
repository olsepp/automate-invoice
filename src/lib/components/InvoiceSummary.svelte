<script lang="ts">
	import { TriangleAlert } from '@lucide/svelte';
	import { formatMoney, formatNumber } from '#lib/format.ts';
	import type { InvoiceSummary } from '#lib/invoice-list.ts';
	import Skeleton from './ui/Skeleton.svelte';
	import Stat from './ui/Stat.svelte';

	type Props = {
		/** Null while the first load runs: shows skeletons of the same size. */
		summary: InvoiceSummary | null;
	};

	let { summary }: Props = $props();

	const plural = (n: number, one: string, many: string) =>
		`${formatNumber(n)} ${n === 1 ? one : many}`;
</script>

<div class="space-y-2">
	<dl class="grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-3 lg:grid-cols-5">
		{#if summary}
			<Stat label="Invoices" value={formatNumber(summary.count)} />
			<Stat label="Net" value={formatMoney(summary.net)} />
			<Stat label="VAT" value={formatMoney(summary.vat)} />
			<Stat label="Total" value={formatMoney(summary.total)} />
			<Stat label="Unpaid" value={formatNumber(summary.unpaid)} />
		{:else}
			{#each ['Invoices', 'Net', 'VAT', 'Total', 'Unpaid'] as label (label)}
				<div>
					<dt class="text-xs tracking-wide text-muted uppercase">{label}</dt>
					<dd class="mt-1 flex h-7 items-center"><Skeleton width="6rem" height="1.25rem" /></dd>
				</div>
			{/each}
		{/if}
	</dl>

	{#if summary && (summary.otherCurrency || summary.flagged)}
		<div class="flex flex-wrap gap-x-6 gap-y-1 text-xs">
			{#if summary.flagged}
				<p class="flex items-center gap-1.5 text-amber-800">
					<TriangleAlert size={14} class="shrink-0" />
					{plural(summary.flagged, 'invoice', 'invoices')} may be skipped in the export
				</p>
			{/if}
			{#if summary.otherCurrency}
				<p class="text-muted">
					+ {plural(summary.otherCurrency, 'invoice', 'invoices')} in other currencies, not included in
					totals
				</p>
			{/if}
		</div>
	{/if}
</div>
