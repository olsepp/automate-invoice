<script lang="ts" module>
	export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
	export type ButtonSize = 'sm' | 'md';
</script>

<script lang="ts">
	import type { LucideIcon } from '@lucide/svelte';
	import type { Snippet } from 'svelte';
	import type { HTMLAnchorAttributes, HTMLButtonAttributes } from 'svelte/elements';
	import Spinner from './Spinner.svelte';

	type Props = Omit<HTMLButtonAttributes, 'children'> &
		Pick<HTMLAnchorAttributes, 'href' | 'download' | 'target' | 'rel'> & {
			variant?: ButtonVariant;
			size?: ButtonSize;
			/** Shows a spinner (in place of the icon, or over the label) and disables the button. */
			loading?: boolean;
			/** Icon before the label. */
			icon?: LucideIcon;
			children: Snippet;
		};

	let {
		variant = 'secondary',
		size = 'md',
		loading = false,
		icon: Icon,
		href,
		disabled,
		type = 'button',
		class: className = '',
		children,
		...rest
	}: Props = $props();

	const variants: Record<ButtonVariant, string> = {
		primary: 'bg-accent text-white shadow-xs hover:bg-accent-hover',
		secondary: 'border border-border bg-surface text-ink shadow-xs hover:bg-stone-50',
		ghost: 'text-ink hover:bg-stone-100',
		danger: 'bg-danger-800 text-white shadow-xs hover:bg-red-900'
	};
	const sizes: Record<ButtonSize, string> = {
		sm: 'h-8 gap-1.5 px-3 text-xs',
		md: 'h-9 gap-2 px-4 text-sm'
	};

	const classes = $derived([
		'relative inline-flex shrink-0 items-center justify-center rounded-control font-medium whitespace-nowrap transition-colors',
		// A busy button is disabled too, but keeps its colour so it doesn't look unavailable.
		loading
			? 'cursor-wait'
			: 'disabled:cursor-not-allowed disabled:opacity-50 aria-disabled:cursor-not-allowed aria-disabled:opacity-50',
		variants[variant],
		sizes[size],
		className
	]);
</script>

{#snippet content()}
	{#if Icon}
		{#if loading}<Spinner />{:else}<Icon size={16} class="shrink-0" />{/if}
		{@render children()}
	{:else if loading}
		<!-- The label stays (invisible) so the button keeps its width. -->
		<span class="invisible">{@render children()}</span>
		<span class="absolute inset-0 flex items-center justify-center"><Spinner /></span>
	{:else}
		{@render children()}
	{/if}
{/snippet}

{#if href !== undefined}
	<!-- Callers pass hrefs built with resolve(). -->
	<!-- eslint-disable svelte/no-navigation-without-resolve -->
	<a
		{href}
		class={classes}
		aria-busy={loading || undefined}
		aria-disabled={disabled || undefined}
		{...rest as HTMLAnchorAttributes}
	>
		{@render content()}
	</a>
	<!-- eslint-enable svelte/no-navigation-without-resolve -->
{:else}
	<button
		{type}
		class={classes}
		disabled={disabled || loading}
		aria-busy={loading || undefined}
		{...rest}
	>
		{@render content()}
	</button>
{/if}
