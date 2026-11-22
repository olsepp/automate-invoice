<script lang="ts" module>
	export interface SegmentOption {
		value: string;
		label: string;
		/** Muted text after the label, e.g. "in progress". */
		suffix?: string;
		disabled?: boolean;
		/** Tooltip, e.g. why the option is disabled. */
		title?: string;
	}
</script>

<script lang="ts">
	type Props = {
		options: SegmentOption[];
		/** The selected value, or null for no selection. */
		value: string | null;
		/** Accessible name of the group. */
		label: string;
		onchange: (value: string) => void;
		class?: string;
	};

	let { options, value, label, onchange, class: className = '' }: Props = $props();

	const buttons: HTMLButtonElement[] = $state([]);

	/** Roving tabindex: the selected option, or the first enabled one when nothing is selected. */
	const tabStop = $derived(
		options.some((o) => o.value === value && !o.disabled)
			? value
			: (options.find((o) => !o.disabled)?.value ?? null)
	);

	/** Arrow keys move to the next enabled option and select it, like native radio buttons. */
	function onkeydown(event: KeyboardEvent, index: number) {
		const enabled = options.flatMap((o, i) => (o.disabled ? [] : [i]));
		const position = enabled.indexOf(index);
		let target: number | undefined;
		switch (event.key) {
			case 'ArrowRight':
			case 'ArrowDown':
				target = enabled[(position + 1) % enabled.length];
				break;
			case 'ArrowLeft':
			case 'ArrowUp':
				target = enabled[(position - 1 + enabled.length) % enabled.length];
				break;
			case 'Home':
				target = enabled[0];
				break;
			case 'End':
				target = enabled.at(-1);
				break;
			default:
				return;
		}
		event.preventDefault();
		if (target === undefined) return;
		buttons[target]?.focus();
		if (options[target].value !== value) onchange(options[target].value);
	}
</script>

<div
	role="radiogroup"
	aria-label={label}
	class="inline-flex max-w-full flex-wrap gap-1 rounded-control bg-stone-100 p-1 {className}"
>
	{#each options as option, i (option.value)}
		{@const checked = option.value === value}
		<button
			bind:this={buttons[i]}
			type="button"
			role="radio"
			aria-checked={checked}
			disabled={option.disabled}
			title={option.title}
			tabindex={option.value === tabStop ? 0 : -1}
			onclick={() => !checked && onchange(option.value)}
			onkeydown={(event) => onkeydown(event, i)}
			class={[
				'inline-flex h-8 items-center gap-1.5 rounded-md px-3 text-sm font-medium whitespace-nowrap transition-colors',
				checked
					? 'bg-accent text-white shadow-xs'
					: 'text-stone-600 hover:bg-white/70 hover:text-ink',
				'disabled:cursor-not-allowed disabled:text-stone-400 disabled:hover:bg-transparent'
			]}
		>
			{option.label}
			{#if option.suffix}
				<span class="text-xs font-normal {checked ? 'text-white/80' : 'text-muted'}">
					{option.suffix}
				</span>
			{/if}
		</button>
	{/each}
</div>
