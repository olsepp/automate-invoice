<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { HTMLAttributes } from 'svelte/elements';

	type Props = Omit<HTMLAttributes<HTMLElement>, 'children'> & {
		/** Rendered above the body, separated by a border. */
		header?: Snippet;
		/** Pads the body (default). Turn off for edge-to-edge content such as tables. */
		padded?: boolean;
		children?: Snippet;
	};

	let { header, padded = true, class: className = '', children, ...rest }: Props = $props();
</script>

<section
	class="relative overflow-clip rounded-card border border-border bg-surface shadow-xs {className}"
	{...rest}
>
	{#if header}
		<div class="border-b border-border px-5 py-4 sm:px-6">{@render header()}</div>
	{/if}
	{#if children}
		<div class={padded ? 'p-5 sm:p-6' : ''}>{@render children()}</div>
	{/if}
</section>
