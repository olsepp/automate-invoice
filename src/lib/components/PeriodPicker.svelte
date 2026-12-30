<script lang="ts">
	import { CalendarRange, ChevronLeft, ChevronRight } from '@lucide/svelte';
	import { quarterOf } from '#lib/emta.ts';
	import { formatDateRange } from '#lib/format.ts';
	import { exactQuarter, quartersOfYear, type Period } from '#lib/period.ts';
	import SegmentedControl, { type SegmentOption } from './ui/SegmentedControl.svelte';

	/** Picks one calendar quarter: a year stepper and Q1–Q4. Future quarters can't be picked. */
	type Props = {
		/** Always exactly one quarter. */
		period: Period;
		/** YYYY-MM-DD */
		today: string;
		onchange: (period: Period) => void;
	};

	let { period, today, onchange }: Props = $props();

	const currentYear = $derived(quarterOf(today).year);
	const selectedQuarter = $derived(exactQuarter(period));

	// The year shown in the stepper follows the period, but the user can browse other years.
	let shownYear = $derived(quarterOf(period.from).year);

	const quarters = $derived(quartersOfYear(shownYear, today));
	const options: SegmentOption[] = $derived(
		quarters.map((q) => ({
			value: String(q.quarter),
			label: `Q${q.quarter}`,
			suffix: q.state === 'current' ? 'käimas' : undefined,
			disabled: q.state === 'future',
			title: q.state === 'future' ? 'See kvartal pole veel alanud.' : undefined
		}))
	);
	const selectedValue = $derived(
		selectedQuarter?.year === shownYear ? String(selectedQuarter.quarter) : null
	);

	function pickQuarter(value: string) {
		const quarter = quarters.find((q) => String(q.quarter) === value);
		if (quarter) onchange({ from: quarter.from, to: quarter.to });
	}

	const stepperButton =
		'flex size-8 items-center justify-center rounded-control text-muted hover:bg-stone-100 hover:text-ink disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent';
</script>

<div class="flex flex-wrap items-center gap-x-6 gap-y-4">
	<div class="flex flex-wrap items-center gap-x-4 gap-y-3">
		<div class="flex items-center gap-1">
			<button
				type="button"
				class={stepperButton}
				aria-label="Eelmine aasta"
				onclick={() => shownYear--}
			>
				<ChevronLeft size={16} />
			</button>
			<span class="w-12 text-center font-semibold tabular-nums" aria-live="polite">
				{shownYear}
			</span>
			<button
				type="button"
				class={stepperButton}
				aria-label="Järgmine aasta"
				disabled={shownYear >= currentYear}
				onclick={() => shownYear++}
			>
				<ChevronRight size={16} />
			</button>
		</div>

		<SegmentedControl
			label="{shownYear}. aasta kvartal"
			{options}
			value={selectedValue}
			onchange={pickQuarter}
		/>
	</div>

	<p class="flex items-center gap-2 text-ink">
		<CalendarRange size={16} class="shrink-0 text-muted" />
		<span class="sr-only">Valitud periood:</span>
		<span class="tabular-nums">{formatDateRange(period.from, period.to)}</span>
	</p>
</div>
