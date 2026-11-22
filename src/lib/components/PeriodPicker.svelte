<script lang="ts">
	import { ChevronDown, ChevronLeft, ChevronRight } from '@lucide/svelte';
	import { slide } from 'svelte/transition';
	import { quarterOf } from '#lib/emta.ts';
	import { formatDateRange } from '#lib/format.ts';
	import { motion } from '#lib/motion.ts';
	import {
		exactQuarter,
		isIsoDate,
		isLongPeriod,
		quartersOfYear,
		samePeriod,
		type Period
	} from '#lib/period.ts';
	import Button from './ui/Button.svelte';
	import SegmentedControl, { type SegmentOption } from './ui/SegmentedControl.svelte';

	type Props = {
		period: Period;
		/** YYYY-MM-DD */
		today: string;
		onchange: (period: Period) => void;
	};

	let { period, today, onchange }: Props = $props();

	const currentYear = $derived(quarterOf(today).year);
	const selectedQuarter = $derived(exactQuarter(period));
	const isCustom = $derived(!selectedQuarter);

	// The year shown in the stepper follows the period, but the user can browse other years.
	let shownYear = $derived(quarterOf(period.from).year);

	const quarters = $derived(quartersOfYear(shownYear, today));
	const options: SegmentOption[] = $derived(
		quarters.map((q) => ({
			value: String(q.quarter),
			label: `Q${q.quarter}`,
			suffix: q.state === 'current' ? 'in progress' : undefined,
			disabled: q.state === 'future',
			title: q.state === 'future' ? "This quarter hasn't started yet." : undefined
		}))
	);
	const selectedValue = $derived(
		selectedQuarter?.year === shownYear ? String(selectedQuarter.quarter) : null
	);

	function pickQuarter(value: string) {
		const quarter = quarters.find((q) => String(q.quarter) === value);
		if (quarter) onchange({ from: quarter.from, to: quarter.to });
	}

	// Custom range: the panel is open while a custom range is active, or when the user opens it.
	let customToggled = $state(false);
	const customOpen = $derived(isCustom || customToggled);
	let draftFrom = $derived(period.from);
	let draftTo = $derived(period.to);

	const draftProblem = $derived.by(() => {
		if (!isIsoDate(draftFrom) || !isIsoDate(draftTo)) return 'Enter both dates.';
		if (draftFrom > draftTo) return 'The start date must be on or before the end date.';
		return null;
	});
	const draft = $derived({ from: draftFrom, to: draftTo });
	const draftIsApplied = $derived(samePeriod(draft, period));

	function apply(event: SubmitEvent) {
		event.preventDefault();
		if (draftProblem || draftIsApplied) return;
		// A range that is exactly a quarter selects that quarter, and the panel closes.
		customToggled = false;
		onchange(draft);
	}

	function toggleCustom() {
		if (isCustom) return; // stays open while a custom range is active
		customToggled = !customToggled;
	}
</script>

<div class="space-y-4">
	<div class="flex flex-wrap items-center gap-x-4 gap-y-3">
		<div class="flex items-center gap-1">
			<button
				type="button"
				class="flex size-8 items-center justify-center rounded-control text-muted hover:bg-stone-100 hover:text-ink"
				aria-label="Previous year"
				onclick={() => shownYear--}
			>
				<ChevronLeft size={16} />
			</button>
			<span class="w-12 text-center font-semibold tabular-nums" aria-live="polite">
				{shownYear}
			</span>
			<button
				type="button"
				class="flex size-8 items-center justify-center rounded-control text-muted hover:bg-stone-100 hover:text-ink disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent"
				aria-label="Next year"
				disabled={shownYear >= currentYear}
				onclick={() => shownYear++}
			>
				<ChevronRight size={16} />
			</button>
		</div>

		<SegmentedControl
			label="Quarter of {shownYear}"
			{options}
			value={selectedValue}
			onchange={pickQuarter}
		/>
	</div>

	<div class="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
		<p class="text-ink">
			<span class="sr-only">Selected period:</span>
			{formatDateRange(period.from, period.to)}
		</p>
		<button
			type="button"
			class="inline-flex items-center gap-1 rounded-control text-sm font-medium text-accent hover:underline aria-disabled:cursor-default aria-disabled:no-underline"
			aria-expanded={customOpen}
			aria-controls="custom-range"
			aria-disabled={isCustom || undefined}
			onclick={toggleCustom}
		>
			Custom range
			<ChevronDown
				size={16}
				class="transition-transform motion-reduce:transition-none {customOpen ? 'rotate-180' : ''}"
			/>
		</button>
	</div>

	{#if customOpen}
		<form
			id="custom-range"
			class="space-y-2 rounded-control border border-border bg-stone-50 p-4"
			transition:slide={{ duration: motion(200) }}
			onsubmit={apply}
			novalidate
		>
			<div class="flex flex-wrap items-end gap-3">
				<label class="flex flex-col gap-1 text-xs font-medium text-muted">
					From
					<input type="date" class="control" bind:value={draftFrom} max={today} />
				</label>
				<label class="flex flex-col gap-1 text-xs font-medium text-muted">
					To
					<input type="date" class="control" bind:value={draftTo} />
				</label>
				<Button type="submit" variant="primary" disabled={!!draftProblem || draftIsApplied}>
					Apply
				</Button>
			</div>
			{#if draftProblem}
				<p class="text-xs text-muted">{draftProblem}</p>
			{:else if isLongPeriod(draft)}
				<p class="text-xs text-muted">Long ranges take longer to load from Merit.</p>
			{:else if draftIsApplied && isCustom}
				<p class="text-xs text-muted">This range is shown below.</p>
			{/if}
		</form>
	{/if}
</div>
