<script lang="ts">
	import { onMount } from 'svelte';
	import { Eye } from '@lucide/svelte';
	import { authState, loadAuth } from '#lib/auth.svelte.js';
	import { loadChampionData } from '#lib/champions.svelte.js';
	import AccessGate from '#lib/components/layout/AccessGate.svelte';
	import Navbar from '#lib/components/layout/Navbar.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import { initPreferences } from '#lib/preferences.svelte.js';
	import { initTheme } from '#lib/theme.svelte.js';
	import './layout.css';

	let { children } = $props();

	onMount(() => {
		initTheme();
		initPreferences();
		void loadAuth();
		void loadChampionData();
	});
</script>

<svelte:head>
	<title>Customy 5v5</title>
</svelte:head>

{#if !authState.loading && !authState.error && authState.user.member}
	<div class="flex min-h-screen flex-col">
		<Navbar />
		{#if authState.user.admin && authState.previewAsMember}
			<div
				role="status"
				class="border-b border-amber-500/30 bg-amber-500/10 px-4 py-2 text-xs text-amber-800 dark:text-amber-300"
			>
				<div class="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2">
					<span class="inline-flex items-center gap-1.5 font-medium">
						<Eye class="size-3.5" aria-hidden="true" />
						Podgląd jako zwykły użytkownik — elementy administratora są ukryte.
					</span>
					<Button size="sm" class="h-7 px-2.5 text-xs" onclick={() => (authState.previewAsMember = false)}>
						Wróć do widoku Admin
					</Button>
				</div>
			</div>
		{/if}
		<main class="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
			{@render children()}
		</main>
	</div>
{:else}
	<AccessGate />
{/if}
