<script lang="ts">
	import type { Snippet } from 'svelte';

	type Props = {
		label: string;
		value: string | number;
		/** Muted text under the value, e.g. Merit's exact figure. */
		secondary?: string | Snippet;
		size?: 'md' | 'lg';
		class?: string;
	};

	let { label, value, secondary, size = 'md', class: className = '' }: Props = $props();
</script>

<div class="min-w-0 {className}">
	<dt class="text-xs tracking-wide text-muted uppercase">{label}</dt>
	<dd
		class="mt-1 font-semibold tracking-tight whitespace-nowrap tabular-nums {size === 'lg'
			? 'text-2xl'
			: 'text-lg'}"
	>
		{value}
	</dd>
	{#if secondary}
		<dd class="mt-0.5 text-xs text-muted tabular-nums">
			{#if typeof secondary === 'string'}{secondary}{:else}{@render secondary()}{/if}
		</dd>
	{/if}
</div>
