<script lang="ts">
	import { formatDate, formatDayMonth } from '#lib/format.ts';
	import { invoiceStatus, type InvoiceStatus } from '#lib/invoice-list.ts';
	import Badge, { type BadgeTone } from './ui/Badge.svelte';

	type Props = {
		paid: boolean;
		/** Merit's DueDate (YYYY-MM-DD…), if any. */
		dueDate?: string | null;
		/** YYYY-MM-DD, to tell unpaid from overdue. */
		today: string;
		/** Writes the due date into the label ("Maksmata · tähtaeg 04.08") instead of a tooltip. */
		showDue?: boolean;
		class?: string;
	};

	let { paid, dueDate = null, today, showDue = false, class: className = '' }: Props = $props();

	const badges: Record<InvoiceStatus, { tone: BadgeTone; label: string }> = {
		paid: { tone: 'success', label: 'Makstud' },
		unpaid: { tone: 'neutral', label: 'Maksmata' },
		overdue: { tone: 'warning', label: 'Üle tähtaja' }
	};

	const badge = $derived(badges[invoiceStatus({ Paid: paid, DueDate: dueDate ?? '' }, today)]);
	/** Unpaid invoices only; the year is left out when it is this year's. */
	const due = $derived.by(() => {
		if (paid || !dueDate) return null;
		return dueDate.slice(0, 4) === today.slice(0, 4)
			? formatDayMonth(dueDate)
			: formatDate(dueDate);
	});
</script>

<Badge
	tone={badge.tone}
	class={className}
	title={due && !showDue && dueDate ? `Tähtaeg ${formatDate(dueDate)}` : undefined}
>
	{badge.label}{#if due && showDue}&nbsp;· tähtaeg {due}{/if}
</Badge>
