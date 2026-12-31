<script lang="ts">
	import { LoaderCircle, LogOut, Moon, RefreshCw, ShieldAlert, Sun, Unplug } from '@lucide/svelte';
	import { prefersReducedMotion } from 'svelte/motion';
	import { fly } from 'svelte/transition';
	import { authState, loadAuth } from '#lib/auth.svelte.js';
	import DiscordIcon from '#lib/components/shared/DiscordIcon.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import { themeState, toggleTheme } from '#lib/theme.svelte.js';
	import Logotype from '../shared/Logotype.svelte';

	const isDark = $derived(themeState.current === 'dark');
	const themeLabel = $derived(isDark ? 'Włącz jasny motyw' : 'Włącz ciemny motyw');
	const enter = $derived({ y: 12, duration: prefersReducedMotion.current ? 0 : 450 });

	const panelClass = 'flex w-full max-w-md flex-col items-center gap-6 p-6 text-center sm:p-10';
</script>

{#snippet emblem(Icon: typeof ShieldAlert, colorClass: string)}
	<div class="my-2 flex size-14 rotate-45 items-center justify-center border {colorClass}">
		<Icon class="size-6 -rotate-45" aria-hidden="true" />
	</div>
{/snippet}

<div class="relative flex min-h-svh items-center justify-center p-4 sm:p-6">
	<Button
		variant="outline"
		size="icon-sm"
		class="absolute top-4 right-4"
		aria-label={themeLabel}
		title={themeLabel}
		onclick={toggleTheme}
	>
		{#if isDark}
			<Sun aria-hidden="true" />
		{:else}
			<Moon aria-hidden="true" />
		{/if}
	</Button>

	{#if authState.loading}
		<div class="flex flex-col items-center gap-4 text-sm text-muted-foreground" role="status">
			<LoaderCircle class="size-8 animate-spin text-[#C79B3B] motion-reduce:animate-none" aria-hidden="true" />
			<span class="tracking-[0.2em] uppercase">Sprawdzanie dostępu…</span>
		</div>
	{:else if authState.error}
		<section role="alert" class={panelClass} in:fly={enter}>
			{@render emblem(Unplug, 'border-[#C79B3B]/60 bg-[#C79B3B]/10 text-[#C79B3B]')}
			<div class="space-y-2">
				<h1 class="text-2xl font-semibold tracking-tight">Nie udało się połączyć</h1>
				<p class="text-sm text-balance text-muted-foreground">{authState.error}</p>
			</div>
			<Button size="lg" class="w-full" onclick={loadAuth}>
				<RefreshCw aria-hidden="true" />
				Spróbuj ponownie
			</Button>
		</section>
	{:else if !authState.user.id}
		<section
			aria-label="Logowanie"
			class="flex w-full max-w-md flex-col items-center gap-2 p-6 text-center sm:p-10"
			in:fly={enter}
		>
			<div class="group relative isolate flex w-full justify-center">
				<div
					class="pointer-events-none absolute inset-0 -z-10 scale-90 rounded-full blur-2xl transition-all duration-500 group-hover:scale-125 group-hover:bg-[#C79B3B]/5 group-hover:blur-3xl motion-reduce:transition-none"
					aria-hidden="true"
				></div>
				<Logotype class="w-full max-w-80 transition-colors duration-300 group-hover:text-[#C79B3B]" />
			</div>
			<Button
				href="/auth/login"
				size="lg"
				class="group"
				data-sveltekit-reload
			>
				<DiscordIcon class="group-hover:text-[#5865F2]"/>
				Zaloguj się przez <div class="-ml-1 group-hover:text-[#5865F2]">Discord</div>
			</Button>
		</section>
	{:else}
		<section aria-labelledby="no-access-title" class={panelClass} in:fly={enter}>
			{@render emblem(ShieldAlert, 'border-red-500/60 bg-red-500/10 text-red-500')}
			<div class="space-y-3">
				<h1 id="no-access-title" class="text-2xl font-semibold tracking-tight text-red-500">
					Brak dostępu
				</h1>
				<p class="text-sm text-balance text-muted-foreground">
					{#if authState.requiredRole}
						Aby korzystać z aplikacji, poproś administratora o nadanie Ci roli
						<strong class="font-semibold text-red-500">{authState.requiredRole}</strong>
						na serwerze Discord.
					{:else}
						Administrator nie skonfigurował jeszcze wymaganej roli Discord. Skontaktuj się z
						administratorem.
					{/if}
				</p>
				{#if authState.requiredRole}
					<p class="text-xs text-muted-foreground">
						Po nadaniu roli aktualizacja dostępu może potrwać do 60 sekund.
					</p>
				{/if}
			</div>
			<div class="flex w-full flex-col gap-2">
				<Button size="lg" class="w-full" onclick={loadAuth}>
					<RefreshCw aria-hidden="true" />
					Sprawdź ponownie
				</Button>
				<Button href="/auth/logout" variant="ghost" class="w-full" data-sveltekit-reload>
					<LogOut aria-hidden="true" />
					Wyloguj z Discorda
				</Button>
			</div>
		</section>
	{/if}
</div>