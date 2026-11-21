<script lang="ts">
	import { resolve } from '$app/paths';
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

	// Keep the loaded list when navigating back from an invoice page.
	export const snapshot: Snapshot<{
		from: string;
		to: string;
		invoices: InvoiceListItem[];
		loaded: boolean;
	}> = {
		capture: () => ({ from, to, invoices: $state.snapshot(invoices), loaded }),
		restore: (value) => ({ from, to, invoices, loaded } = value)
	};

	async function load(event?: SubmitEvent) {
		event?.preventDefault();
		loading = true;
		errorMessage = '';
		try {
			const response = await fetch(`/api/invoices?${new URLSearchParams({ from, to })}`);
			if (!response.ok) {
				const body = (await response.json().catch(() => null)) as { message?: string } | null;
				throw new Error(body?.message ?? `Request failed with ${response.status}`);
			}
			invoices = (await response.json()) as InvoiceListItem[];
			loaded = true;
		} catch (e) {
			errorMessage = e instanceof Error ? e.message : String(e);
		} finally {
			loading = false;
		}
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
