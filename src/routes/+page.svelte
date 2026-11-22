<script lang="ts">
	import { resolve } from '$app/paths';
	import { quarterOf, quarterOfRange, quarterRange, type EmtaExport } from '#lib/emta.ts';
	import type { InvoiceListItem } from '#lib/invoice.ts';
	import type { Snapshot } from './$types';

	function isoDate(date: Date) {
		const pad = (n: number) => String(n).padStart(2, '0');
		return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
	}

	const today = new Date();
	let from = $state(isoDate(new Date(today.getFullYear(), today.getMonth() - 1, 1)));
	let to = $state(isoDate(today));

	let invoices = $state<InvoiceListItem[]>([]);
	let loading = $state(false);
	let errorMessage = $state('');
	let loaded = $state(false);
	/** The range of the list on screen, which the export uses (the inputs may have changed since). */
	let loadedFrom = $state('');
	let loadedTo = $state('');

	let exportResult = $state<EmtaExport | null>(null);
	let exporting = $state(false);
	let exportError = $state('');

	// Keep the loaded list when navigating back from an invoice page.
	export const snapshot: Snapshot<{
		from: string;
		to: string;
		invoices: InvoiceListItem[];
		loaded: boolean;
		loadedFrom?: string;
		loadedTo?: string;
	}> = {
		capture: () => ({
			from,
			to,
			invoices: $state.snapshot(invoices),
			loaded,
			loadedFrom,
			loadedTo
		}),
		restore: (value) => {
			({ from, to, invoices, loaded } = value);
			// Snapshots saved by an older version of the page have no loaded range; the list was
			// loaded with the dates in the inputs then.
			loadedFrom = value.loadedFrom ?? value.from;
			loadedTo = value.loadedTo ?? value.to;
		}
	};

	/** The current quarter and the 7 before it, newest first. */
	const quarterOptions = Array.from({ length: 8 }, (_, i) => {
		const current = quarterOf(isoDate(today));
		const index = current.year * 4 + (current.quarter - 1) - i;
		const quarter = { year: Math.floor(index / 4), quarter: (index % 4) + 1 };
		return { key: `${quarter.year}-Q${quarter.quarter}`, ...quarter, ...quarterRange(quarter) };
	});
	const selectedQuarter = $derived(
		quarterOptions.find((q) => q.from === from && q.to === to)?.key ?? ''
	);

	function pickQuarter(event: Event & { currentTarget: HTMLSelectElement }) {
		const quarter = quarterOptions.find((q) => q.key === event.currentTarget.value);
		if (quarter) ({ from, to } = quarter);
	}

	const exportQuarter = $derived(
		loaded && loadedFrom && loadedTo ? quarterOfRange(loadedFrom, loadedTo) : null
	);

	async function getJson<T>(url: string): Promise<T> {
		const response = await fetch(url);
		if (!response.ok) {
			const body = (await response.json().catch(() => null)) as { message?: string } | null;
			throw new Error(body?.message ?? `Request failed with ${response.status}`);
		}
		return (await response.json()) as T;
	}

	async function load(event?: SubmitEvent) {
		event?.preventDefault();
		loading = true;
		errorMessage = '';
		exportResult = null;
		exportError = '';
		try {
			invoices = await getJson<InvoiceListItem[]>(
				`/api/invoices?${new URLSearchParams({ from, to })}`
			);
			loaded = true;
			loadedFrom = from;
			loadedTo = to;
		} catch (e) {
			errorMessage = e instanceof Error ? e.message : String(e);
		} finally {
			loading = false;
		}
	}

	async function prepareExport() {
		exporting = true;
		exportError = '';
		exportResult = null;
		try {
			exportResult = await getJson<EmtaExport>(
				`/api/export/emta?${new URLSearchParams({ from: loadedFrom, to: loadedTo })}`
			);
		} catch (e) {
			exportError = e instanceof Error ? e.message : String(e);
		} finally {
			exporting = false;
		}
	}

	function downloadXml(result: EmtaExport) {
		const url = URL.createObjectURL(new Blob([result.xml], { type: 'application/xml' }));
		const link = document.createElement('a');
		link.href = url;
		link.download = result.filename;
		link.click();
		setTimeout(() => URL.revokeObjectURL(url));
	}

	const money = (n: number) => n.toFixed(2);
	const day = (d: string) => d?.slice(0, 10);
</script>

<svelte:head>
	<title>Automate Invoice</title>
</svelte:head>

<main class="mx-auto max-w-5xl p-8">
	<h1 class="text-2xl font-semibold">Sales invoices: metsamaterjal</h1>
	<p class="mt-1 text-sm text-gray-600">
		Only invoices with a line for item <code>metsamat</code>.
	</p>

	<form class="mt-6 flex flex-wrap items-end gap-4" onsubmit={load}>
		<label class="flex flex-col text-sm">
			Quarter
			<select value={selectedQuarter} onchange={pickQuarter} class="mt-1 rounded">
				<option value="">Custom dates</option>
				{#each quarterOptions as q (q.key)}
					<option value={q.key}>{q.year} Q{q.quarter}</option>
				{/each}
			</select>
		</label>
		<label class="flex flex-col text-sm">
			From
			<input type="date" bind:value={from} required class="mt-1 rounded" />
		</label>
		<label class="flex flex-col text-sm">
			To
			<input type="date" bind:value={to} required class="mt-1 rounded" />
		</label>
		<button
			type="submit"
			disabled={loading}
			class="rounded bg-gray-900 px-4 py-2 text-white disabled:opacity-50"
		>
			{loading ? 'Loading…' : 'Load invoices'}
		</button>
	</form>

	{#if errorMessage}
		<p class="mt-6 rounded border border-red-300 bg-red-50 p-3 text-red-800">{errorMessage}</p>
	{/if}

	{#if loaded}
		<section class="mt-6 rounded border p-4">
			<h2 class="font-semibold">e-MTA forest transactions XML</h2>
			{#if !exportQuarter}
				<p class="mt-1 text-sm text-amber-800">
					One file covers one calendar quarter. The loaded range {loadedFrom} – {loadedTo} spans more
					than one, so load a range within a single quarter to export.
				</p>
			{:else}
				<p class="mt-1 text-sm text-gray-600">
					Forest material sales (MMM) for {exportQuarter.year} Q{exportQuarter.quarter},
					{loadedFrom} – {loadedTo}.
				</p>
				{#if !exportQuarter.full}
					<p class="mt-2 rounded border border-amber-300 bg-amber-50 p-2 text-sm text-amber-900">
						This range covers only part of the quarter. If e-MTA replaces the quarter's data on
						upload, sales outside the range would be missing.
					</p>
				{/if}
				<button
					type="button"
					onclick={prepareExport}
					disabled={exporting}
					class="mt-3 rounded bg-gray-900 px-4 py-2 text-sm text-white disabled:opacity-50"
				>
					{exporting ? 'Preparing…' : exportResult ? 'Prepare again' : 'Prepare XML'}
				</button>
			{/if}

			{#if exportError}
				<p class="mt-3 rounded border border-red-300 bg-red-50 p-3 text-sm text-red-800">
					{exportError}
				</p>
			{/if}

			{#if exportResult}
				{@const totals = exportResult.totals}
				<table class="mt-4 w-full text-left text-sm">
					<thead class="border-b">
						<tr>
							<th class="py-2"></th>
							<th class="text-right">Rows</th>
							<th class="text-right">Quantity (tm)</th>
							<th class="text-right">Total incl. VAT (€)</th>
							<th class="text-right">VAT (€)</th>
						</tr>
					</thead>
					<tbody>
						<tr class="border-b">
							<td class="py-2">In file (rounded)</td>
							<td class="text-right">{exportResult.rows.length}</td>
							<td class="text-right">{totals.rounded.quantity}</td>
							<td class="text-right">{totals.rounded.total}</td>
							<td class="text-right">{totals.rounded.vat}</td>
						</tr>
						<tr class="border-b text-gray-600">
							<td class="py-2">Merit (exact)</td>
							<td></td>
							<td class="text-right">{totals.exact.quantity}</td>
							<td class="text-right">{totals.exact.total}</td>
							<td class="text-right">{totals.exact.vat}</td>
						</tr>
					</tbody>
				</table>

				{#if exportResult.rows.length}
					<details class="mt-4 text-sm">
						<summary class="cursor-pointer">Rows in the file ({exportResult.rows.length})</summary>
						<table class="mt-2 w-full text-left">
							<thead class="border-b">
								<tr>
									<th class="py-2">Invoice</th>
									<th>Date</th>
									<th>Buyer</th>
									<th>Reg no</th>
									<th class="text-right">tm</th>
									<th class="text-right">Total €</th>
									<th class="text-right">VAT €</th>
								</tr>
							</thead>
							<tbody>
								{#each exportResult.rows as row (row.invoiceId)}
									<tr class="border-b">
										<td class="py-2">{row.documentNo}</td>
										<td>{row.date}</td>
										<td>{row.buyerName}</td>
										<td>{row.buyerCode}</td>
										<td class="text-right">
											{row.quantity} <span class="text-gray-500">({row.exact.quantity})</span>
										</td>
										<td class="text-right">
											{row.total} <span class="text-gray-500">({row.exact.total})</span>
										</td>
										<td class="text-right">
											{row.vat} <span class="text-gray-500">({row.exact.vat})</span>
										</td>
									</tr>
								{/each}
							</tbody>
						</table>
					</details>
				{/if}

				{#if exportResult.skipped.length}
					<div class="mt-4 rounded border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
						<p class="font-medium">
							Skipped {exportResult.skipped.length}
							{exportResult.skipped.length === 1 ? 'invoice' : 'invoices'}. Fix them in Merit and
							prepare again.
						</p>
						<ul class="mt-1 list-disc pl-5">
							{#each exportResult.skipped as skipped (skipped.invoiceId)}
								<li>
									<a
										href={resolve('/invoices/[id]', { id: skipped.invoiceId })}
										class="font-medium underline"
									>
										{skipped.invoiceNo}
									</a>
									({skipped.customerName}): {skipped.reason}
								</li>
							{/each}
						</ul>
					</div>
				{/if}

				<p class="mt-4 text-sm text-gray-600">
					e-MTA may replace data you've already entered by hand for this quarter. Include all of the
					quarter's sales in the file, and check the totals in e-MTA before submitting.
				</p>
				<button
					type="button"
					onclick={() => exportResult && downloadXml(exportResult)}
					class="mt-3 rounded bg-green-700 px-4 py-2 text-sm text-white"
				>
					Download {exportResult.filename}
				</button>
			{/if}
		</section>

		<p class="mt-6 text-sm text-gray-600">{invoices.length} invoices</p>
		<table class="mt-2 w-full text-left text-sm">
			<thead class="border-b">
				<tr>
					<th class="py-2">No</th>
					<th>Date</th>
					<th>Customer</th>
					<th>Reg no</th>
					<th>VAT no</th>
					<th class="text-right">Net</th>
					<th class="text-right">VAT</th>
					<th class="text-right">Total</th>
					<th>Currency</th>
					<th>Due</th>
					<th>Paid</th>
				</tr>
			</thead>
			<tbody>
				{#each invoices as invoice (invoice.SIHId)}
					<!-- The link's ::after covers the whole row, so the full row is clickable. -->
					<tr class="relative border-b hover:bg-gray-50">
						<td class="py-2">
							<a
								href={resolve('/invoices/[id]', { id: invoice.SIHId })}
								class="font-medium after:absolute after:inset-0"
							>
								{invoice.InvoiceNo}
							</a>
						</td>
						<td>{day(invoice.DocumentDate)}</td>
						<td>{invoice.CustomerName}</td>
						<td>{invoice.CustomerRegNo || '—'}</td>
						<td>{invoice.VatRegNo || '—'}</td>
						<td class="text-right">{money(invoice.TotalAmount)}</td>
						<td class="text-right">{money(invoice.TaxAmount)}</td>
						<td class="text-right">{money(invoice.TotalSum)}</td>
						<td>{invoice.CurrencyCode}</td>
						<td>{day(invoice.DueDate)}</td>
						<td>{invoice.Paid ? 'Yes' : 'No'}</td>
					</tr>
				{/each}
			</tbody>
		</table>
	{/if}
</main>
