<script lang="ts">
	import { resolve } from '$app/paths';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const header = $derived(data.invoice.Header);
	const lines = $derived(data.invoice.Lines ?? []);
	const payments = $derived(data.invoice.Payments ?? []);
	const attachment = $derived(data.invoice.Attachment);

	/** Every key that appears in any row, in first-seen order. */
	function columns(rows: Record<string, unknown>[]) {
		return [...new Set(rows.flatMap((row) => Object.keys(row)))];
	}

	function format(value: unknown): string {
		if (value === null || value === undefined || value === '') return '—';
		if (typeof value === 'number') return value.toString();
		if (typeof value === 'boolean') return value ? 'Yes' : 'No';
		if (typeof value === 'string') return value.replace(/^(\d{4}-\d{2}-\d{2})T00:00:00$/, '$1');
		if (Array.isArray(value)) return value.length ? value.map(format).join('; ') : '—';
		if (typeof value === 'object') {
			return Object.entries(value)
				.map(([key, v]) => `${key}: ${format(v)}`)
				.join(', ');
		}
		return JSON.stringify(value);
	}
</script>

<svelte:head>
	<title>Invoice {header.InvoiceNo}</title>
</svelte:head>

<main class="mx-auto max-w-6xl p-8">
	<a href={resolve('/')} class="text-sm text-gray-600 hover:underline">← Back to invoices</a>

	<h1 class="mt-4 text-2xl font-semibold">Invoice {header.InvoiceNo}</h1>
	<p class="text-gray-600">{header.CustomerName}</p>

	<h2 class="mt-8 text-lg font-semibold">Header</h2>
	<dl class="mt-2 grid grid-cols-1 gap-x-8 text-sm sm:grid-cols-2">
		{#each Object.entries(header) as [key, value] (key)}
			<div class="flex justify-between gap-4 border-b py-1.5">
				<dt class="text-gray-600">{key}</dt>
				<dd class="text-right break-all">{format(value)}</dd>
			</div>
		{/each}
	</dl>

	<h2 class="mt-8 text-lg font-semibold">Lines ({lines.length})</h2>
	{#if lines.length}
		{@const cols = columns(lines)}
		<div class="mt-2 overflow-x-auto">
			<table class="w-full text-left text-sm whitespace-nowrap">
				<thead class="border-b">
					<tr>
						{#each cols as col (col)}<th class="py-2 pr-4">{col}</th>{/each}
					</tr>
				</thead>
				<tbody>
					{#each lines as line, i (i)}
						<tr class="border-b">
							{#each cols as col (col)}<td class="py-2 pr-4">{format(line[col])}</td>{/each}
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
	{:else}
		<p class="mt-2 text-sm text-gray-600">No lines.</p>
	{/if}

	<h2 class="mt-8 text-lg font-semibold">Payments ({payments.length})</h2>
	{#if payments.length}
		{@const cols = columns(payments)}
		<div class="mt-2 overflow-x-auto">
			<table class="w-full text-left text-sm whitespace-nowrap">
				<thead class="border-b">
					<tr>
						{#each cols as col (col)}<th class="py-2 pr-4">{col}</th>{/each}
					</tr>
				</thead>
				<tbody>
					{#each payments as payment, i (i)}
						<tr class="border-b">
							{#each cols as col (col)}<td class="py-2 pr-4">{format(payment[col])}</td>{/each}
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
	{:else}
		<p class="mt-2 text-sm text-gray-600">No payments.</p>
	{/if}

	<h2 class="mt-8 text-lg font-semibold">Attachment</h2>
	<p class="mt-2 text-sm text-gray-600">
		{attachment?.Filename ?? 'Not requested (AddAttachment is false).'}
	</p>
</main>
