<script lang="ts" module>
	export type StepStatus = 'current' | 'done' | 'locked';
</script>

<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { HTMLAttributes } from 'svelte/elements';
	import Card from './Card.svelte';

	type Props = Omit<HTMLAttributes<HTMLElement>, 'children' | 'title'> & {
		/** The step number shown in the circle. */
		step: number;
		title: string;
		status: StepStatus;
		/** Muted text after the title, e.g. the period. */
		subtitle?: string;
		/** Right side of the header, e.g. a Refresh button. */
		aside?: Snippet;
		padded?: boolean;
		children?: Snippet;
	};

	let {
		step,
		title,
		status,
		subtitle,
		aside,
		padded = true,
		id,
		children,
		...rest
	}: Props = $props();

	const titleId = $derived(`${id ?? `step-${step}`}-title`);

	const circle: Record<StepStatus, string> = {
		done: 'bg-accent text-white border-accent',
		current: 'border-accent text-accent bg-surface',
		locked: 'border-border text-muted bg-surface'
	};
	const statusText: Record<StepStatus, string> = {
		done: 'tehtud',
		current: 'praegune samm',
		locked: 'pole veel saadaval'
	};
</script>

<Card {id} aria-labelledby={titleId} {padded} {...rest}>
	{#snippet header()}
		<div class="flex min-h-8 flex-wrap items-center justify-between gap-x-4 gap-y-2">
			<div class="flex min-w-0 items-center gap-3">
				<span
					class="flex size-6 shrink-0 items-center justify-center rounded-full border-[1.5px] text-xs font-semibold tabular-nums {circle[
						status
					]}"
					aria-hidden="true"
				>
					{step}
				</span>
				<h2 id={titleId} class="text-lg font-semibold tracking-tight">
					{title}
					<span class="sr-only">(samm {step}, {statusText[status]})</span>
				</h2>
				{#if subtitle}
					<span class="truncate text-sm text-muted">{subtitle}</span>
				{/if}
			</div>
			{#if aside}
				<div class="flex items-center gap-2">{@render aside()}</div>
			{/if}
		</div>
	{/snippet}
	{@render children?.()}
</Card>
