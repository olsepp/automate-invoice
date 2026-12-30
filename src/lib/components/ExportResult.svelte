<script lang="ts">
	import { Check, CircleCheck, Download, FileCode, RefreshCw, TriangleAlert } from '@lucide/svelte';
	import { resolve } from '$app/paths';
	import type { EmtaExport } from '#lib/emta.ts';
	import { formatDate, formatDecimalString, formatNumber } from '#lib/format.ts';
	import { flowSearch, quarterLabel, type Period } from '#lib/period.ts';
	import Badge from './ui/Badge.svelte';
	import Button from './ui/Button.svelte';
	import Callout from './ui/Callout.svelte';
	import Stat from './ui/Stat.svelte';
	import XmlPreview from './XmlPreview.svelte';

	/** Step 3: the made file. The download comes first; the checking views are folded below. */
	type Props = {
		result: EmtaExport;
		period: Period;
		/** Makes the file again (after fixing skipped invoices in Merit). */
		onregenerate: () => void;
	};

	let { result, period, onregenerate }: Props = $props();

	const plural = (n: number, one: string, many: string) =>
		`${formatNumber(n)} ${n === 1 ? one : many}`;
	const whole = (n: number) => formatNumber(n, { maxDecimals: 0 });
	const skippedTitle = (n: number) =>
		n === 1
			? '1 arve jäeti failist välja. Paranda see Meritis ja koosta fail uuesti.'
			: `${formatNumber(n)} arvet jäeti failist välja. Paranda need Meritis ja koosta fail uuesti.`;

	const totals = $derived(result.totals);
	const label = $derived(quarterLabel(result));

	/** Details links come back to this step. */
	const detailsHref = (id: string) =>
		resolve(`/invoices/[id]${flowSearch(period, 'fail')}`, { id });

	let downloaded = $state(false);
	function download() {
		const url = URL.createObjectURL(new Blob([result.xml], { type: 'application/xml' }));
		const link = document.createElement('a');
		link.href = url;
		link.download = result.filename;
		link.click();
		setTimeout(() => URL.revokeObjectURL(url));
		downloaded = true;
		setTimeout(() => (downloaded = false), 2000);
	}

	const numberCell = 'px-3 py-2 text-right whitespace-nowrap tabular-nums';
</script>

<div class="space-y-5">
	<!-- The file itself, with the main action. -->
	<div
		class="flex flex-wrap items-center gap-x-5 gap-y-4 rounded-control border border-border bg-stone-50 p-4 sm:p-5"
	>
		<span
			class="flex size-11 shrink-0 items-center justify-center rounded-control border border-border bg-surface text-accent"
			aria-hidden="true"
		>
			<FileCode size={20} />
		</span>
		<div class="min-w-0 flex-1">
			<p class="truncate font-mono text-sm font-medium" title={result.filename}>
				{result.filename}
			</p>
			<div class="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted">
				<span>Metsatehingute teatis, {label}</span>
				{#if result.skipped.length}
					<Badge tone="warning">
						<TriangleAlert size={12} />
						{plural(result.skipped.length, 'arve', 'arvet')} välja jäetud
					</Badge>
				{:else}
					<Badge tone="success">
						<CircleCheck size={12} />
						Kõik arved failis
					</Badge>
				{/if}
			</div>
		</div>
		<Button
			variant="primary"
			icon={downloaded ? Check : Download}
			onclick={download}
			class="w-full sm:w-auto"
		>
			{downloaded ? 'Alla laaditud' : 'Laadi alla'}
		</Button>
	</div>

	<dl class="grid grid-cols-2 gap-x-6 gap-y-5 px-1 sm:grid-cols-4">
		<Stat size="lg" label="Tehingud" value={formatNumber(result.rows.length)} />
		<Stat
			size="lg"
			label="Kogus (tm)"
			value={whole(totals.rounded.quantity)}
			secondary="Merit: {formatDecimalString(totals.exact.quantity)}"
		/>
		<Stat
			size="lg"
			label="Kokku koos KM-ga (€)"
			value={whole(totals.rounded.total)}
			secondary="Merit: {formatDecimalString(totals.exact.total)}"
		/>
		<Stat
			size="lg"
			label="Käibemaks (€)"
			value={whole(totals.rounded.vat)}
			secondary="Merit: {formatDecimalString(totals.exact.vat)}"
		/>
	</dl>

	{#if result.skipped.length}
		<Callout tone="warning" title={skippedTitle(result.skipped.length)}>
			<ul class="divide-y divide-warning-300/60">
				{#each result.skipped as skipped (skipped.invoiceId)}
					<li class="flex flex-wrap gap-x-3 gap-y-0.5 py-2 first:pt-0 last:pb-0">
						<a
							href={detailsHref(skipped.invoiceId)}
							class="font-medium underline underline-offset-2"
						>
							{skipped.invoiceNo}
						</a>
						<span>{skipped.customerName}</span>
						<span class="basis-full sm:basis-auto sm:before:mr-3 sm:before:content-['·']">
							{skipped.reason}
						</span>
					</li>
				{/each}
			</ul>
			{#snippet actions()}
				<Button size="sm" icon={RefreshCw} onclick={onregenerate}>Koosta uuesti</Button>
			{/snippet}
		</Callout>
	{/if}

	<Callout title="Enne üleslaadimist">
		e-MTA võib asendada andmed, mille oled selle kvartali kohta juba käsitsi sisestanud. Lisa faili
		kõik kvartali müügid ja kontrolli enne esitamist e-MTA-s kogusummasid.
	</Callout>

	<div class="space-y-3">
		{#if result.rows.length}
			<details class="rounded-control border border-border">
				<summary class="px-4 py-3 font-medium select-none">
					Tehingud failis ({formatNumber(result.rows.length)})
				</summary>
				<div class="overflow-x-auto border-t border-border">
					<table class="w-full min-w-[40rem] text-left text-sm">
						<thead class="text-xs text-muted">
							<tr class="border-b border-border">
								<th scope="col" class="py-2 pr-3 pl-4 font-medium">Arve</th>
								<th scope="col" class="px-3 py-2 font-medium">Kuupäev</th>
								<th scope="col" class="px-3 py-2 font-medium">Ostja</th>
								<th scope="col" class="px-3 py-2 font-medium">Registrikood</th>
								<th scope="col" class="px-3 py-2 text-right font-medium">tm</th>
								<th scope="col" class="px-3 py-2 text-right font-medium">Kokku €</th>
								<th scope="col" class="py-2 pr-4 pl-3 text-right font-medium">KM €</th>
							</tr>
						</thead>
						<tbody>
							{#each result.rows as row (row.invoiceId)}
								<tr class="border-b border-border last:border-b-0">
									<td class="py-2 pr-3 pl-4 font-medium whitespace-nowrap">
										<a href={detailsHref(row.invoiceId)} class="hover:underline">
											{row.documentNo}
										</a>
									</td>
									<td class="px-3 py-2 whitespace-nowrap tabular-nums">{formatDate(row.date)}</td>
									<td class="max-w-56 truncate px-3 py-2">{row.buyerName}</td>
									<td class="px-3 py-2 tabular-nums">{row.buyerCode}</td>
									{#each [[row.quantity, row.exact.quantity], [row.total, row.exact.total], [row.vat, row.exact.vat]] as const as [rounded, exact], i (i)}
										<td class="{numberCell} {i === 2 ? 'pr-4' : ''}">
											{whole(rounded)}
											<span class="ml-1 text-xs text-muted">({formatDecimalString(exact)})</span>
										</td>
									{/each}
								</tr>
							{/each}
						</tbody>
					</table>
				</div>
			</details>
		{/if}

		<details class="rounded-control border border-border">
			<summary class="px-4 py-3 font-medium select-none">Vaata XML-i</summary>
			<div class="border-t border-border">
				<XmlPreview xml={result.xml} />
			</div>
		</details>
	</div>
</div>
