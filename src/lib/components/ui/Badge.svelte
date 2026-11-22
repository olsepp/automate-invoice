<script lang="ts" module>
	export type BadgeTone = 'neutral' | 'accent' | 'success' | 'warning' | 'danger';
</script>

<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { HTMLAttributes } from 'svelte/elements';

	type Props = Omit<HTMLAttributes<HTMLSpanElement>, 'children'> & {
		tone?: BadgeTone;
		children: Snippet;
	};

	let { tone = 'neutral', class: className = '', children, ...rest }: Props = $props();

	const tones: Record<BadgeTone, string> = {
		neutral: 'bg-stone-100 text-stone-700 ring-stone-200',
		accent: 'bg-accent-soft text-accent ring-accent/20',
		success: 'bg-success-50 text-success-700 ring-success-700/20',
		warning: 'bg-warning-50 text-warning-900 ring-warning-300',
		danger: 'bg-danger-50 text-danger-800 ring-danger-300'
	};
</script>

<span
	class="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap ring-1 ring-inset {tones[
		tone
	]} {className}"
	{...rest}
>
	{@render children()}
</span>
