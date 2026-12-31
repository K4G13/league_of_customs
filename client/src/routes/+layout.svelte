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
	<title>League of Customs</title>
</svelte:head>

{#if !authState.loading && !authState.error && authState.user.member}
	<div class="flex min-h-screen flex-col">
		<Navbar />
		<main class="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
			{@render children()}
		</main>
	</div>
{:else}
	<AccessGate />
{/if}
