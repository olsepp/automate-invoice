<script lang="ts">
	import '@fontsource-variable/inter';
	import './layout.css';
	import { TriangleAlert } from '@lucide/svelte';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import favicon from '#lib/assets/favicon.svg';
	import NavigationProgress from '#lib/components/NavigationProgress.svelte';
	import Badge from '#lib/components/ui/Badge.svelte';
	import type { LayoutProps } from './$types';

	let { data, children }: LayoutProps = $props();

	/** The setup note lives in the export step; keep the period when already on the list. */
	const setupHref = $derived(
		`${resolve('/')}${page.url.pathname === resolve('/') ? page.url.search : ''}#export`
	);
</script>

<svelte:head>
	<link rel="icon" href={favicon} />
</svelte:head>

<NavigationProgress />

<header class="border-b border-border bg-surface">
	<div class="mx-auto flex h-14 max-w-5xl items-center justify-between gap-4 px-4 sm:px-6">
		<a
			href={resolve('/')}
			class="flex items-center gap-2.5 rounded-control font-semibold tracking-tight"
		>
			<span class="size-4 rotate-45 rounded-[3px] bg-accent" aria-hidden="true"></span>
			Sales invoice processor
		</a>

		{#if data.declarantCode}
			<span class="hidden text-xs text-muted tabular-nums sm:inline">
				Declarant {data.declarantCode}
			</span>
		{:else}
			<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- built from resolve('/') -->
			<a href={setupHref} class="rounded-full">
				<Badge tone="warning">
					<TriangleAlert size={12} />
					Declarant code not set
				</Badge>
			</a>
		{/if}
	</div>
</header>

<main class="mx-auto max-w-5xl px-4 py-8 sm:px-6">
	{@render children()}
</main>
