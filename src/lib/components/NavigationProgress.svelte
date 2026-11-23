<script lang="ts">
	import { fade } from 'svelte/transition';
	import { navigating } from '$app/state';
	import { motion } from '#lib/motion.ts';
	import ProgressBar from './ui/ProgressBar.svelte';

	/** Only show the bar for navigations slower than this, so fast ones don't flash. */
	const DELAY_MS = 150;

	let visible = $state(false);

	$effect(() => {
		if (!navigating.to) {
			visible = false;
			return;
		}
		const timer = setTimeout(() => (visible = true), DELAY_MS);
		return () => clearTimeout(timer);
	});
</script>

{#if visible}
	<div class="fixed inset-x-0 top-0 z-50" transition:fade={{ duration: motion(150) }}>
		<ProgressBar label="Lehe laadimine" class="bg-transparent" />
	</div>
{/if}
