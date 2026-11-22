<script lang="ts">
	type Props = {
		/** CSS width, e.g. `6rem` or `60%`. */
		width?: string;
		/** CSS height; match the text or control it stands in for so nothing shifts. */
		height?: string;
		class?: string;
	};

	let { width = '100%', height = '1rem', class: className = '' }: Props = $props();
</script>

<span
	class="block animate-pulse rounded bg-stone-100 motion-reduce:animate-none {className}"
	style:width
	style:height
	aria-hidden="true"
></span>
