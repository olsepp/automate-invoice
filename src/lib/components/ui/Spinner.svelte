<script lang="ts">
	import { LoaderCircle } from '@lucide/svelte';

	let { class: className = '' }: { class?: string } = $props();
</script>

<!-- Decorative: the surrounding control says what is loading (aria-busy, label). -->
<LoaderCircle size={16} class="shrink-0 animate-spin {className}" />
