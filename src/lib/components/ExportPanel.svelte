<script lang="ts">
	import {
		Check,
		CircleCheck,
		Copy,
		Download,
		FileCode,
		RefreshCw,
		TriangleAlert
	} from '@lucide/svelte';
	import { slide } from 'svelte/transition';
	import { resolve } from '$app/paths';
	import type { EmtaExport } from '#lib/emta.ts';
	import type { ExportState } from '#lib/export-state.ts';
	import { quarterOf, quarterOfRange, quarterRange } from '#lib/emta.ts';
	import { formatDate, formatDecimalString, formatNumber } from '#lib/format.ts';
	import { motion, scrollToHash } from '#lib/motion.ts';
	import {
		periodSearch,
		quarterLabel,
		quartersTouched,
		sameQuarter,
		type Period
	} from '#lib/period.ts';
	import Button from './ui/Button.svelte';
	import Callout from './ui/Callout.svelte';
	import ProgressBar from './ui/ProgressBar.svelte';
	import SegmentedControl from './ui/SegmentedControl.svelte';
	import Stat from './ui/Stat.svelte';
	import Step, { type StepStatus } from './ui/Step.svelte';

	type Props = {
		period: Period;
		/** The list's item code, passed on to the details links. */
		item: string;
		/** YYYY-MM-DD */
		today: string;
		/** Our registry code; without it the export can't be made. */
		declarantCode: string | null;
		/** Invoices in the list, or null while step 2 has no data. */
		invoiceCount: number | null;
		progress: ExportState;
		onprepare: () => void;
		onperiodchange: (period: Period) => void;
	};

	let {
		period,
		item,
		today,
		declarantCode,
		invoiceCount,
		progress,
		onprepare,
		onperiodchange
	}: Props = $props();

	const quarter = $derived(quarterOfRange(period.from, period.to));
	const touched = $derived(quarter ? [] : quartersTouched(period));
	const inProgress = $derived(!!quarter && sameQuarter(quarter, quarterOf(today)));

	const status: StepStatus = $derived(
		progress.status === 'done'
			? 'done'
			: invoiceCount === null || !declarantCode || !quarter
				? 'locked'
				: 'current'
	);

	const plural = (n: number, one: string, many: string) =>
		`${formatNumber(n)} ${n === 1 ? one : many}`;
	/** "a", "a ja b", "a, b ja c" */
	const listing = (items: string[]) =>
		items.length <= 1 ? items.join('') : `${items.slice(0, -1).join(', ')} ja ${items.at(-1)}`;
	const skippedTitle = (n: number) =>
		n === 1
			? '1 arve jäeti välja. Paranda see Meritis ja koosta fail uuesti.'
			: `${formatNumber(n)} arvet jäeti välja. Paranda need Meritis ja koosta fail uuesti.`;
	const whole = (n: number) => formatNumber(n, { maxDecimals: 0 });

	const liveMessage = $derived.by(() => {
		if (progress.status === 'preparing') return 'XML-faili koostamine…';
		if (progress.status === 'error') return `Eksport ebaõnnestus: ${progress.error.message}`;
		if (progress.status !== 'done') return '';
		const { rows, skipped } = progress.result;
		return `XML valmis: ${plural(rows.length, 'tehing', 'tehingut')}${skipped.length ? `, ${formatNumber(skipped.length)} välja jäetud` : ''}.`;
	});

	// Short-lived confirmations on the Copy and Download buttons.
	let copied = $state(false);
	let downloaded = $state(false);
	function flash(set: (value: boolean) => void) {
		set(true);
		setTimeout(() => set(false), 2000);
	}

	async function copyXml(xml: string) {
		try {
			await navigator.clipboard.writeText(xml);
			flash((v) => (copied = v));
		} catch {
			// Clipboard blocked (e.g. no permission); the XML can still be selected by hand.
		}
	}

	function downloadXml(result: EmtaExport) {
		const url = URL.createObjectURL(new Blob([result.xml], { type: 'application/xml' }));
		const link = document.createElement('a');
		link.href = url;
		link.download = result.filename;
		link.click();
		setTimeout(() => URL.revokeObjectURL(url));
		flash((v) => (downloaded = v));
	}

	const detailsHref = (id: string) =>
		resolve(`/invoices/[id]${periodSearch(period, item)}`, { id });

	/** The XML file as tables: top-level values, and one table per section (MMM, MMO, …). */
	interface XmlTables {
		fields: { name: string; value: string }[];
		sections: { name: string; columns: string[]; rows: string[][] }[];
	}

	/** Reads the generated XML back, so the table shows exactly what's in the file. */
	function xmlTables(xml: string): XmlTables | null {
		if (typeof DOMParser === 'undefined') return null;
		const doc = new DOMParser().parseFromString(xml, 'application/xml');
		if (doc.querySelector('parsererror')) return null;
		const tables: XmlTables = { fields: [], sections: [] };
		for (const element of doc.documentElement.children) {
			const text = element.textContent?.trim() ?? '';
			if (element.children.length === 0 && text) {
				tables.fields.push({ name: element.tagName, value: text });
				continue;
			}
			const records = [...element.children];
			const columns = [...new Set(records.flatMap((r) => [...r.children].map((c) => c.tagName)))];
			const rows = records.map((record) =>
				columns.map(
					(column) => [...record.children].find((c) => c.tagName === column)?.textContent ?? ''
				)
			);
			tables.sections.push({ name: element.tagName, columns, rows });
		}
		return tables;
	}

	let xmlView = $state<'table' | 'xml'>('table');
</script>

<Step
	id="export"
	tabindex={-1}
	step={3}
	title="e-MTA eksport"
	subtitle={quarter ? quarterLabel(quarter) : undefined}
	{status}
	class="scroll-mt-6 focus:outline-none"
>
	<p class="sr-only" role="status">{liveMessage}</p>

	{#if !declarantCode}
		<Callout tone="warning" title="Eksport pole veel seadistatud">
			Ekspordi lubamiseks lisa oma registrikood faili <code class="font-mono text-xs">.env</code>
			muutujana <code class="font-mono text-xs">DECLARANT_CODE</code> ja taaskäivita rakendus.
		</Callout>
	{:else if !quarter}
		<Callout title="Üks fail hõlmab ühte kalendrikvartalit.">
			{#if touched.length <= 4}
				See vahemik hõlmab kvartaleid {listing(touched.map(quarterLabel))}.
			{:else}
				See vahemik hõlmab {formatNumber(touched.length)} kvartalit.
				<a href="#period" class="font-medium text-accent hover:underline" onclick={scrollToHash}>
					Vali kvartal
				</a>
			{/if}
			{#snippet actions()}
				{#if touched.length <= 4}
					{#each touched as q (quarterLabel(q))}
						<Button size="sm" onclick={() => onperiodchange(quarterRange(q))}>
							Vali {quarterLabel(q)}
						</Button>
					{/each}
				{/if}
			{/snippet}
		</Callout>
	{:else if invoiceCount === null}
		<p class="text-muted">Eksport on saadaval, kui arved on laaditud.</p>
	{:else}
		{@const label = quarterLabel(quarter)}
		{@const preparing = progress.status === 'preparing'}
		<div class="space-y-4">
			<div>
				<h3 class="font-semibold">Metsatehingute teatis, {label}</h3>
				<p class="mt-1 text-muted">
					Kontrollitakse {plural(invoiceCount, 'arve', 'arvet')}. Iga arve laaditakse Meritist
					eraldi ja see võib võtta kuni minuti.
				</p>
			</div>

			{#if !quarter.full}
				<Callout tone="warning">
					See vahemik hõlmab ainult osa kvartalist {label}. Kui e-MTA asendab üleslaadimisel
					kvartali andmed, jääksid vahemikust väljapoole jäävad müügid puudu.
					{#snippet actions()}
						<Button size="sm" onclick={() => onperiodchange(quarterRange(quarter))}>
							Kasuta kogu kvartalit
						</Button>
					{/snippet}
				</Callout>
			{/if}
			{#if inProgress}
				<Callout tone="warning">
					{label} pole veel lõppenud. Pärast tänast tehtud müügid sellesse faili ei jõua.
				</Callout>
			{/if}

			{#if progress.status !== 'done'}
				<div class="space-y-3">
					<Button variant="primary" icon={FileCode} loading={preparing} onclick={onprepare}>
						{preparing ? 'Koostan…' : 'Koosta XML-fail'}
					</Button>
					{#if preparing}
						<div class="max-w-sm space-y-2" transition:slide={{ duration: motion(150) }}>
							<ProgressBar label="XML-faili koostamine" class="rounded-full" />
							<p class="text-xs text-muted">
								Kontrollin Meritis arveid ({formatNumber(invoiceCount)})…
							</p>
						</div>
					{/if}
				</div>
			{/if}

			{#if progress.status === 'error'}
				<div transition:slide={{ duration: motion(200) }}>
					<Callout
						tone="danger"
						title="XML-faili koostamine ebaõnnestus."
						details={progress.error.details}
					>
						{progress.error.message}
						{#snippet actions()}
							<Button size="sm" icon={RefreshCw} onclick={onprepare}>Proovi uuesti</Button>
						{/snippet}
					</Callout>
				</div>
			{/if}

			{#if progress.status === 'done'}
				{@const result = progress.result}
				{@const totals = result.totals}
				{@const tables = xmlTables(result.xml)}
				{@const view = tables ? xmlView : 'xml'}
				<div class="space-y-5" transition:slide={{ duration: motion(200) }}>
					<p class="flex items-center gap-2 font-medium">
						{#if result.skipped.length}
							<TriangleAlert size={16} class="text-amber-600" />
							{plural(result.rows.length, 'tehing', 'tehingut')},
							{plural(result.skipped.length, 'arve', 'arvet')} välja jäetud
						{:else}
							<CircleCheck size={16} class="text-success-700" />
							Valmis: {plural(result.rows.length, 'tehing', 'tehingut')}
						{/if}
					</p>

					<dl
						class="grid grid-cols-2 gap-x-6 gap-y-4 rounded-control border border-border bg-stone-50 p-4 sm:grid-cols-4"
					>
						<Stat size="lg" label="Read" value={formatNumber(result.rows.length)} />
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
								<Button size="sm" icon={RefreshCw} onclick={onprepare}>Koosta uuesti</Button>
							{/snippet}
						</Callout>
					{/if}

					{#if result.rows.length}
						<details class="group rounded-control border border-border">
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
												<td class="px-3 py-2 whitespace-nowrap tabular-nums">
													{formatDate(row.date)}
												</td>
												<td class="max-w-56 truncate px-3 py-2">{row.buyerName}</td>
												<td class="px-3 py-2 tabular-nums">{row.buyerCode}</td>
												{#each [[row.quantity, row.exact.quantity], [row.total, row.exact.total], [row.vat, row.exact.vat]] as const as [rounded, exact], i (i)}
													<td
														class="px-3 py-2 text-right whitespace-nowrap tabular-nums {i === 2
															? 'pr-4'
															: ''}"
													>
														{whole(rounded)}
														<span class="ml-1 text-xs text-muted">
															({formatDecimalString(exact)})
														</span>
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
							<div class="flex flex-wrap items-center justify-between gap-2 px-4 py-2">
								{#if tables}
									<SegmentedControl
										label="XML-i vaade"
										value={xmlView}
										options={[
											{ value: 'table', label: 'Tabel' },
											{ value: 'xml', label: 'XML' }
										]}
										onchange={(v) => (xmlView = v as 'table' | 'xml')}
									/>
								{/if}
								<Button
									size="sm"
									icon={copied ? Check : Copy}
									onclick={() => copyXml(result.xml)}
									class="ml-auto"
								>
									{copied ? 'Kopeeritud' : 'Kopeeri XML'}
								</Button>
							</div>
							{#if view === 'table' && tables}
								<div class="max-h-96 overflow-auto border-t border-border font-mono text-xs">
									<dl class="flex flex-wrap gap-x-6 gap-y-2 bg-stone-50 px-4 py-3">
										{#each tables.fields as field (field.name)}
											<div>
												<dt class="text-muted">{field.name}</dt>
												<dd class="font-medium">{field.value}</dd>
											</div>
										{/each}
									</dl>
									{#each tables.sections as section (section.name)}
										<div class="border-t border-border">
											<p class="px-4 py-2 font-medium">
												{section.name}
												<span class="ml-1 font-normal text-muted">
													{section.rows.length
														? `(${formatNumber(section.rows.length)})`
														: '(tühi)'}
												</span>
											</p>
											{#if section.rows.length}
												<table class="w-full text-left">
													<thead class="text-muted">
														<tr class="border-y border-border bg-stone-50">
															{#each section.columns as column (column)}
																<th
																	scope="col"
																	class="px-3 py-2 font-medium whitespace-nowrap first:pl-4 last:pr-4"
																>
																	{column}
																</th>
															{/each}
														</tr>
													</thead>
													<tbody>
														{#each section.rows as row, r (r)}
															<tr class="border-b border-border last:border-b-0">
																{#each row as cell, c (c)}
																	<td class="px-3 py-1.5 whitespace-nowrap first:pl-4 last:pr-4">
																		{cell}
																	</td>
																{/each}
															</tr>
														{/each}
													</tbody>
												</table>
											{/if}
										</div>
									{/each}
								</div>
							{:else}
								<pre
									class="max-h-96 overflow-auto border-t border-border bg-stone-50 p-4 font-mono text-xs leading-relaxed">{result.xml}</pre>
							{/if}
						</div>
					</details>

					<Callout title="Enne üleslaadimist">
						e-MTA võib asendada andmed, mille oled selle kvartali kohta juba käsitsi sisestanud.
						Lisa faili kõik kvartali müügid ja kontrolli enne esitamist e-MTA-s kogusummasid.
					</Callout>

					<div class="flex flex-wrap gap-2">
						<Button
							variant="primary"
							icon={downloaded ? Check : Download}
							onclick={() => downloadXml(result)}
							class="max-w-full"
						>
							<span class="truncate">
								{downloaded ? 'Alla laaditud' : `Laadi alla ${result.filename}`}
							</span>
						</Button>
						<Button icon={RefreshCw} onclick={onprepare}>Koosta uuesti</Button>
					</div>
				</div>
			{/if}
		</div>
	{/if}
</Step>
