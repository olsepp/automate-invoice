<script lang="ts">
	import { ArrowLeft } from '@lucide/svelte';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import { friendlyError } from '#lib/errors.ts';
	import { parseItem } from '#lib/item.ts';
	import { isValidPeriod, periodSearch } from '#lib/period.ts';

	const status = $derived(page.status);
	const raw = $derived(page.error?.message ?? '');

	const title = $derived(
		status === 404 ? 'Ei leitud' : status === 502 ? 'Merit ei vasta' : 'Midagi läks valesti'
	);
	const message = $derived.by(() => {
		if (status === 404) {
			return page.route.id === '/invoices/[id]'
				? 'Seda arvet pole olemas või see on Meritis kustutatud.'
				: 'Seda lehte pole olemas.';
		}
		if (status === 502) return friendlyError(502, raw).message;
		return 'Rakenduses tekkis ootamatu viga. Proovi uuesti või mine tagasi arvete juurde.';
	});
	/** 404 messages are ours and say nothing new; others may help when reporting a problem. */
	const details = $derived(status !== 404 && raw ? raw : '');

	/** Details pages carry the list's period and item in their URL; go back to the same list. */
	const backHref = $derived.by(() => {
		const period = {
			from: page.url.searchParams.get('from') ?? '',
			to: page.url.searchParams.get('to') ?? ''
		};
		return isValidPeriod(period)
			? `${resolve('/')}${periodSearch(period, parseItem(page.url))}`
			: resolve('/');
	});
</script>

<svelte:head>
	<title>{title} · Müügiarvete töötleja</title>
</svelte:head>

<div class="flex justify-center py-12">
	<Card class="w-full max-w-md text-center">
		<p class="text-sm font-semibold text-accent tabular-nums">{status}</p>
		<h1 class="mt-1 text-2xl font-semibold tracking-tight">{title}</h1>
		<p class="mt-3 text-muted">{message}</p>

		{#if details}
			<details class="mt-4 text-left">
				<summary class="text-xs font-medium text-muted hover:text-ink">
					Tehnilised üksikasjad
				</summary>
				<pre
					class="mt-2 max-h-48 overflow-auto rounded-control bg-stone-50 p-3 font-mono text-xs break-all whitespace-pre-wrap text-muted">{details}</pre>
			</details>
		{/if}

		<div class="mt-6">
			<Button href={backHref} variant="primary" icon={ArrowLeft}>Tagasi arvete juurde</Button>
		</div>
	</Card>
</div>
