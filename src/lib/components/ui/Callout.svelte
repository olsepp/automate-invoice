<script lang="ts" module>
	export type CalloutTone = 'info' | 'warning' | 'danger' | 'success';
</script>

<script lang="ts">
	import { CircleCheck, CircleX, Info, TriangleAlert, type LucideIcon } from '@lucide/svelte';
	import type { Snippet } from 'svelte';

	type Props = {
		tone?: CalloutTone;
		title?: string;
		/** Replaces the tone's default icon. */
		icon?: LucideIcon;
		children?: Snippet;
		/** Buttons under the body. */
		actions?: Snippet;
		/** Raw technical text, shown collapsed under "Technical details". */
		details?: string;
		class?: string;
	};

	let {
		tone = 'info',
		title,
		icon,
		children,
		actions,
		details,
		class: className = ''
	}: Props = $props();

	const tones: Record<CalloutTone, { box: string; icon: string; Icon: LucideIcon }> = {
		info: { box: 'border-border bg-stone-50 text-ink', icon: 'text-muted', Icon: Info },
		warning: {
			box: 'border-warning-300 bg-warning-50 text-warning-900',
			icon: 'text-amber-600',
			Icon: TriangleAlert
		},
		danger: {
			box: 'border-danger-300 bg-danger-50 text-danger-800',
			icon: 'text-red-600',
			Icon: CircleX
		},
		success: {
			box: 'border-success-700/25 bg-success-50 text-success-700',
			icon: 'text-success-700',
			Icon: CircleCheck
		}
	};

	const style = $derived(tones[tone]);
	const Icon = $derived(icon ?? style.Icon);
</script>

<div
	class="flex gap-3 rounded-control border p-4 text-sm {style.box} {className}"
	role={tone === 'danger' ? 'alert' : 'status'}
>
	<Icon size={16} class="mt-0.5 shrink-0 {style.icon}" />
	<div class="min-w-0 flex-1 space-y-2">
		{#if title}<p class="font-medium">{title}</p>{/if}
		{#if children}<div class="space-y-2 leading-relaxed">{@render children()}</div>{/if}
		{#if details}
			<details class="group">
				<summary class="w-fit text-xs font-medium opacity-80 hover:opacity-100">
					Tehnilised üksikasjad
				</summary>
				<pre
					class="mt-2 max-h-48 overflow-auto rounded-md bg-white/60 p-2 font-mono text-xs break-all whitespace-pre-wrap opacity-90">{details}</pre>
			</details>
		{/if}
		{#if actions}<div class="flex flex-wrap gap-2 pt-1">{@render actions()}</div>{/if}
	</div>
</div>
