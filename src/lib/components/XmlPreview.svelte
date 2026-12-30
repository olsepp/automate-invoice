<script lang="ts">
	import { Check, Copy } from '@lucide/svelte';
	import { formatNumber } from '#lib/format.ts';
	import Button from './ui/Button.svelte';
	import SegmentedControl from './ui/SegmentedControl.svelte';

	/** The generated XML, as tables read back from the file or as the raw text. */
	type Props = { xml: string };

	let { xml }: Props = $props();

	/** The XML file as tables: top-level values, and one table per section (MMM, MMO, …). */
	interface XmlTables {
		fields: { name: string; value: string }[];
		sections: { name: string; columns: string[]; rows: string[][] }[];
	}

	/** Reads the generated XML back, so the table shows exactly what's in the file. */
	function xmlTables(source: string): XmlTables | null {
		if (typeof DOMParser === 'undefined') return null;
		const doc = new DOMParser().parseFromString(source, 'application/xml');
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

	const tables = $derived(xmlTables(xml));
	let xmlView = $state<'table' | 'xml'>('table');
	const view = $derived(tables ? xmlView : 'xml');

	let copied = $state(false);
	async function copyXml() {
		try {
			await navigator.clipboard.writeText(xml);
			copied = true;
			setTimeout(() => (copied = false), 2000);
		} catch {
			// Clipboard blocked (e.g. no permission); the XML can still be selected by hand.
		}
	}
</script>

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
	<Button size="sm" icon={copied ? Check : Copy} onclick={copyXml} class="ml-auto">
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
						{section.rows.length ? `(${formatNumber(section.rows.length)})` : '(tühi)'}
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
										<td class="px-3 py-1.5 whitespace-nowrap first:pl-4 last:pr-4">{cell}</td>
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
		class="max-h-96 overflow-auto border-t border-border bg-stone-50 p-4 font-mono text-xs leading-relaxed">{xml}</pre>
{/if}
