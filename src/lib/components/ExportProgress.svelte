<script lang="ts">
	import { FileCode, X } from '@lucide/svelte';
	import { Delayed } from '#lib/delayed.svelte.ts';
	import { formatNumber } from '#lib/format.ts';
	import Button from './ui/Button.svelte';
	import ProgressBar from './ui/ProgressBar.svelte';

	/**
	 * The locked "making the file" view. Everything else on the page waits; the only way out is
	 * Katkesta (or the browser's Back, which the page also treats as cancelling).
	 */
	type Props = {
		/** Invoices being checked in Merit. */
		invoiceCount: number;
		/** The quarter, e.g. "2026 Q3". */
		label: string;
		oncancel: () => void;
	};

	let { invoiceCount, label, oncancel }: Props = $props();

	// Elapsed time, so a slow Merit doesn't look like a frozen app.
	let seconds = $state(0);
	$effect(() => {
		const start = Date.now();
		const timer = setInterval(() => (seconds = Math.floor((Date.now() - start) / 1000)), 1000);
		return () => clearInterval(timer);
	});
	const elapsed = $derived(`${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`);

	const slow = new Delayed(() => true, 10_000);

	const invoices = $derived(
		`${formatNumber(invoiceCount)} ${invoiceCount === 1 ? 'arve' : 'arvet'}`
	);
</script>

<div class="flex flex-col items-center px-6 py-14 text-center" aria-busy="true">
	<span
		class="flex size-11 items-center justify-center rounded-full bg-accent-soft text-accent"
		aria-hidden="true"
	>
		<FileCode size={20} />
	</span>
	<h3 class="mt-4 text-base font-semibold">Koostan XML-faili</h3>
	<p class="mt-1 text-muted">
		Metsatehingute teatis, {label}. Kontrollin Meritis {invoices}.
	</p>

	<div class="mt-6 w-full max-w-xs">
		<ProgressBar label="XML-faili koostamine" class="rounded-full" />
		<p class="mt-2 text-xs text-muted tabular-nums" aria-hidden="true">{elapsed}</p>
	</div>

	<p
		class="mt-1 min-h-5 text-xs text-muted transition-opacity duration-300 motion-reduce:transition-none {slow.current
			? 'opacity-100'
			: 'opacity-0'}"
	>
		Iga arve laaditakse Meritist eraldi, see võib võtta kuni minuti.
	</p>

	<Button class="mt-6" icon={X} onclick={oncancel}>Katkesta</Button>
</div>
