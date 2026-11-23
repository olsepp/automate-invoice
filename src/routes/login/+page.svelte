<script lang="ts">
	import { LogIn } from '@lucide/svelte';
	import { enhance } from '$app/forms';
	import Button from '#lib/components/ui/Button.svelte';
	import Callout from '#lib/components/ui/Callout.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import type { PageProps } from './$types';

	let { form }: PageProps = $props();

	let submitting = $state(false);
</script>

<svelte:head>
	<title>Logi sisse · Müügiarvete töötleja</title>
</svelte:head>

<div class="flex justify-center py-12">
	<Card class="w-full max-w-sm">
		<h1 class="text-xl font-semibold tracking-tight">Logi sisse</h1>

		<form
			method="POST"
			class="mt-5 space-y-4"
			use:enhance={() => {
				submitting = true;
				return async ({ update }) => {
					await update({ reset: false });
					submitting = false;
				};
			}}
		>
			{#if form?.message}
				<Callout tone="danger">{form.message}</Callout>
			{/if}

			<label class="block space-y-1.5">
				<span class="text-sm font-medium">Kasutajanimi</span>
				<input
					name="username"
					class="control w-full"
					autocomplete="username"
					autocapitalize="none"
					spellcheck="false"
					required
					value={form?.username ?? ''}
				/>
			</label>

			<label class="block space-y-1.5">
				<span class="text-sm font-medium">Parool</span>
				<input
					name="password"
					type="password"
					class="control w-full"
					autocomplete="current-password"
					required
				/>
			</label>

			<Button type="submit" variant="primary" icon={LogIn} loading={submitting} class="w-full">
				Logi sisse
			</Button>
		</form>
	</Card>
</div>
