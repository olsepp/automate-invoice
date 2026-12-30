<script lang="ts" module>
	export type StepStatus = 'current' | 'done' | 'locked';
</script>

<script lang="ts">
	import { Check, Pencil } from '@lucide/svelte';
	import type { Snippet } from 'svelte';
	import { slide } from 'svelte/transition';
	import { motion } from '#lib/motion.ts';

	/**
	 * One step of an accordion stepper. Render inside an `<ol>`: each step is an `<li>` with a
	 * numbered circle on a vertical rail, and a card that is open only while the step is current.
	 */
	type Props = {
		/** Used for the heading's id (`{id}-title`), which the page focuses on a step change. */
		id: string;
		/** The number shown in the circle. */
		step: number;
		title: string;
		status: StepStatus;
		/** Muted text after the title while the step is open, e.g. the period. */
		subtitle?: string;
		/** One line under the title while the step is done, e.g. the chosen quarter. */
		summary?: Snippet;
		/** One line under the title while the step is locked: what opens it. */
		hint?: string;
		/** Reopens a done step. Without it, a done step has no "Muuda" button. */
		onedit?: () => void;
		/** Disables "Muuda" (while something is loading). */
		editDisabled?: boolean;
		/** Right side of the header while open, e.g. a Refresh button. */
		aside?: Snippet;
		/** Action bar at the bottom of the open card; it sticks to the viewport's bottom edge. */
		footer?: Snippet;
		/** Pads the body (default). Turn off for edge-to-edge content such as tables. */
		padded?: boolean;
		/** The last step draws no rail below its circle. */
		last?: boolean;
		children?: Snippet;
	};

	let {
		id,
		step,
		title,
		status,
		subtitle,
		summary,
		hint,
		onedit,
		editDisabled = false,
		aside,
		footer,
		padded = true,
		last = false,
		children
	}: Props = $props();

	const titleId = $derived(`${id}-title`);
	const open = $derived(status === 'current');

	const circle: Record<StepStatus, string> = {
		done: 'border-accent bg-accent text-white',
		current: 'border-accent bg-surface text-accent shadow-[0_0_0_4px_var(--color-accent-soft)]',
		locked: 'border-border bg-canvas text-muted'
	};
	const card: Record<StepStatus, string> = {
		done: 'border-border bg-surface',
		current: 'border-stone-300 bg-surface shadow-sm',
		locked: 'border-dashed border-border bg-transparent'
	};
	const statusText: Record<StepStatus, string> = {
		done: 'tehtud',
		current: 'praegune samm',
		locked: 'pole veel saadaval'
	};
</script>

<li class="relative pl-11 sm:pl-12" aria-current={open ? 'step' : undefined}>
	{#if !last}
		<!-- The rail to the next step's circle; filled in once this step is done. -->
		<span
			class="absolute top-[3.25rem] -bottom-7 left-[0.9375rem] w-0.5 rounded-full transition-colors duration-300 motion-reduce:transition-none {status ===
			'done'
				? 'bg-accent'
				: 'bg-border'}"
			aria-hidden="true"
		></span>
	{/if}
	<span
		class="absolute top-4 left-0 flex size-8 items-center justify-center rounded-full border-2 text-sm font-semibold tabular-nums transition-colors duration-300 motion-reduce:transition-none {circle[
			status
		]}"
		aria-hidden="true"
	>
		{#if status === 'done'}<Check size={16} strokeWidth={2.5} />{:else}{step}{/if}
	</span>

	<section
		class="relative overflow-clip rounded-card border transition-[border-color,box-shadow] duration-200 {card[
			status
		]}"
		aria-labelledby={titleId}
	>
		<div
			class="flex min-h-16 flex-wrap items-center justify-between gap-x-4 gap-y-2 px-5 py-3.5 sm:px-6 {open
				? 'border-b border-border'
				: ''}"
		>
			<div class="min-w-0">
				<div class="flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-0.5">
					<h2
						id={titleId}
						tabindex="-1"
						class="scroll-mt-6 text-base font-semibold tracking-tight focus:outline-none {status ===
						'locked'
							? 'text-muted'
							: ''}"
					>
						{title}
						<span class="sr-only">(samm {step}, {statusText[status]})</span>
					</h2>
					{#if open && subtitle}
						<span class="truncate text-sm text-muted">{subtitle}</span>
					{/if}
				</div>
				{#if status === 'done' && summary}
					<div class="mt-0.5 text-sm text-muted">{@render summary()}</div>
				{:else if status === 'locked' && hint}
					<p class="mt-0.5 text-sm text-muted">{hint}</p>
				{/if}
			</div>

			{#if open && aside}
				<div class="flex items-center gap-2">{@render aside()}</div>
			{:else if status === 'done' && onedit}
				<button
					type="button"
					class="-mr-2 inline-flex h-8 items-center gap-1.5 rounded-control px-2.5 text-sm font-medium text-accent transition-colors hover:bg-accent-soft disabled:cursor-not-allowed disabled:text-muted disabled:opacity-60 disabled:hover:bg-transparent"
					disabled={editDisabled}
					onclick={onedit}
				>
					<Pencil size={14} />
					Muuda<span class="sr-only">: {title}</span>
				</button>
			{/if}
		</div>

		{#if open}
			<div transition:slide={{ duration: motion(220) }}>
				{#if children}
					<div class={padded ? 'p-5 sm:p-6' : ''}>{@render children()}</div>
				{/if}
				{#if footer}
					<div
						class="sticky bottom-0 z-30 flex flex-wrap items-center justify-between gap-x-4 gap-y-3 border-t border-border bg-surface/95 px-5 py-3.5 backdrop-blur-sm sm:px-6"
					>
						{@render footer()}
					</div>
				{/if}
			</div>
		{/if}
	</section>
</li>
