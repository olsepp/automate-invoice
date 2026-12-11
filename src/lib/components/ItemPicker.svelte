<script lang="ts" module>
	import type { Item } from '#lib/item.ts';

	// The company's items rarely change, so they are loaded once per browser session.
	let cached: Item[] | null = null;
</script>

<script lang="ts">
	import { RefreshCw } from '@lucide/svelte';
	import { onMount } from 'svelte';
	import { getJson, isAbortError, toFriendlyError } from '#lib/api.ts';
	import type { FriendlyError } from '#lib/errors.ts';
	import Button from './ui/Button.svelte';

	type Props = {
		/** The selected item code. */
		value: string;
		onchange: (code: string) => void;
	};

	let { value, onchange }: Props = $props();

	let items = $state<Item[] | null>(cached);
	let loading = $state(false);
	let loadError = $state<FriendlyError | null>(null);
	let controller: AbortController | null = null;

	async function load() {
		controller?.abort();
		const request = new AbortController();
		controller = request;
		loading = true;
		loadError = null;
		try {
			cached = await getJson<Item[]>('/api/items', request.signal);
			items = cached;
		} catch (error) {
			if (isAbortError(error) || request.signal.aborted) return;
			loadError = toFriendlyError(error);
		} finally {
			if (controller === request) {
				loading = false;
				controller = null;
			}
		}
	}

	onMount(() => {
		if (!items) void load();
		return () => controller?.abort();
	});

	/** The list, plus the selected code if Merit's list doesn't have it (or isn't loaded yet). */
	const options = $derived.by(() => {
		const list = items ?? [];
		return list.some((item) => item.code === value)
			? list
			: [{ code: value, name: value, unit: null }, ...list];
	});

	const optionLabel = (item: Item) =>
		item.name === item.code
			? item.code
			: `${item.name} (${item.code}${item.unit ? `, ${item.unit}` : ''})`;
</script>

<div class="space-y-1.5">
	<div class="flex flex-wrap items-end gap-3">
		<label class="flex min-w-64 flex-col gap-1 text-xs font-medium text-muted">
			Artikkel
			<select
				class="control"
				{value}
				disabled={loading && !items}
				onchange={(event) => onchange(event.currentTarget.value)}
			>
				{#each options as item (item.code)}
					<option value={item.code}>{optionLabel(item)}</option>
				{/each}
			</select>
		</label>
		{#if loadError}
			<Button size="sm" icon={RefreshCw} {loading} onclick={load}>Proovi uuesti</Button>
		{/if}
	</div>
	{#if loading && !items}
		<p class="text-xs text-muted" role="status">Laen artikleid Meritist…</p>
	{:else if loadError}
		<p class="text-xs text-danger-800" role="alert">
			Artiklite laadimine Meritist ebaõnnestus: {loadError.message}
		</p>
	{:else}
		<p class="text-xs text-muted">Loetelus on arved, millel on rida selle artikliga.</p>
	{/if}
</div>
