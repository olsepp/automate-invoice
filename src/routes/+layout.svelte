<script lang="ts">
	import '@fontsource-variable/inter';
	import './layout.css';
	import { LogOut, TriangleAlert } from '@lucide/svelte';
	import { invalidateAll } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import favicon from '#lib/assets/favicon.svg';
	import NavigationProgress from '#lib/components/NavigationProgress.svelte';
	import Badge from '#lib/components/ui/Badge.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import type { LayoutProps } from './$types';

	let { data, children }: LayoutProps = $props();

	/**
	 * A page restored from the back-forward cache (Back after logging out) still shows what it
	 * showed then. Ask the server again: if the session is gone, its loads redirect to /login.
	 */
	function onPageShow(event: PageTransitionEvent) {
		if (event.persisted) void invalidateAll();
	}

	/** The setup note is shown in the invoices step; keep the period when already on the page. */
	const setupHref = $derived.by(() => {
		const onPage = page.url.pathname === resolve('/');
		const keep = onPage ? [...page.url.searchParams].filter(([name]) => name !== 'step') : [];
		return `${resolve('/')}?${new URLSearchParams([...keep, ['step', 'arved']])}`;
	});
</script>

<svelte:window onpageshow={onPageShow} />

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
			Müügiarvete töötleja
		</a>

		{#if data.loggedIn}
			<div class="flex items-center gap-3">
				{#if data.declarantCode}
					<span class="hidden text-xs text-muted tabular-nums sm:inline">
						Deklarant {data.declarantCode}
					</span>
				{:else}
					<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- built from resolve('/') -->
					<a href={setupHref} class="rounded-full">
						<Badge tone="warning">
							<TriangleAlert size={12} />
							Deklarandi kood puudub
						</Badge>
					</a>
				{/if}

				<!-- A plain form, so logging out reloads the page and clears cached lists. -->
				<form method="POST" action={resolve('/logout')}>
					<Button type="submit" variant="ghost" size="sm" icon={LogOut}>Logi välja</Button>
				</form>
			</div>
		{/if}
	</div>
</header>

<main class="mx-auto max-w-5xl px-4 py-8 sm:px-6">
	{@render children()}
</main>
