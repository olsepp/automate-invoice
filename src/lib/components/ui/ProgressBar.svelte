<script lang="ts">
	type Props = {
		/** What is in progress, for screen readers. */
		label: string;
		class?: string;
	};

	let { label, class: className = '' }: Props = $props();
</script>

<!-- Indeterminate: we never know how far along a Merit request is. -->
<div
	class="h-0.5 overflow-hidden bg-accent-soft {className}"
	role="progressbar"
	aria-label={label}
	aria-busy="true"
>
	<div
		class="h-full w-2/5 animate-indeterminate bg-accent motion-reduce:w-full motion-reduce:animate-none motion-reduce:opacity-60"
	></div>
</div>
