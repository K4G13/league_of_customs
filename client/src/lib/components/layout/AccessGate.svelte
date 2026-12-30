<script lang="ts">
	import { LoaderCircle, LogOut, Moon, RefreshCw, ShieldAlert, Sun } from '@lucide/svelte';
	import { authState, loadAuth } from '#lib/auth.svelte.js';
	import DiscordIcon from '#lib/components/shared/DiscordIcon.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import { themeState, toggleTheme } from '#lib/theme.svelte.js';

	const isDark = $derived(themeState.current === 'dark');
</script>

<div class="relative flex min-h-screen items-center justify-center p-4 sm:p-6">
	<div class="absolute top-4 right-4">
		<Button
			size="icon-sm"
			aria-label={isDark ? 'Włącz jasny motyw' : 'Włącz ciemny motyw'}
			title={isDark ? 'Włącz jasny motyw' : 'Włącz ciemny motyw'}
			onclick={toggleTheme}
		>
			{#if isDark}
				<Sun aria-hidden="true" />
			{:else}
				<Moon aria-hidden="true" />
			{/if}
		</Button>
	</div>

	{#if authState.loading}
		<div class="flex items-center gap-2 text-sm text-muted-foreground" role="status">
			<LoaderCircle class="size-4 animate-spin" aria-hidden="true" />
			<span>Sprawdzanie dostępu…</span>
		</div>
	{:else if authState.error}
		<section
			role="alert"
			class="flex w-full max-w-md flex-col items-center gap-4 rounded-xl border bg-card p-8 text-center text-card-foreground shadow-sm"
		>
			<div class="flex size-12 items-center justify-center rounded-full border bg-muted">
				<ShieldAlert class="size-6 text-destructive" aria-hidden="true" />
			</div>
			<div class="space-y-1.5">
				<h1 class="text-xl font-semibold tracking-tight">Nie udało się połączyć</h1>
				<p class="text-sm text-muted-foreground">{authState.error}</p>
			</div>
			<Button onclick={loadAuth}>
				<RefreshCw aria-hidden="true" />
				Spróbuj ponownie
			</Button>
		</section>
	{:else if !authState.user.id}
		<section
			aria-labelledby="login-title"
			class="flex w-full max-w-md flex-col items-center gap-4 rounded-xl border bg-card p-8 text-center text-card-foreground shadow-sm"
		>
			<div class="space-y-1.5">
				<h1 id="login-title" class="text-2xl font-semibold tracking-tight">Customy 5v5</h1>
				<p class="text-sm text-muted-foreground">
					Zaloguj się przez Discorda, aby uzyskać dostęp do aplikacji.
				</p>
			</div>
			<Button href="/auth/login" data-sveltekit-reload>
				<DiscordIcon />
				Zaloguj przez Discorda
			</Button>
		</section>
	{:else}
		<section
			aria-labelledby="no-access-title"
			class="flex w-full max-w-md flex-col items-center gap-4 rounded-xl border bg-card p-8 text-center text-card-foreground shadow-sm"
		>
			<div class="flex size-12 items-center justify-center rounded-full border bg-muted">
				<ShieldAlert class="size-6 text-destructive" aria-hidden="true" />
			</div>
			<div class="space-y-1.5">
				<h1 id="no-access-title" class="text-2xl font-semibold tracking-tight">Brak dostępu</h1>
				<p class="text-sm text-muted-foreground">
					{#if authState.requiredRole}
						Aby korzystać z aplikacji, poproś administratora o nadanie Ci roli
						<strong class="font-semibold text-foreground">{authState.requiredRole}</strong> na
						serwerze Discord.
					{:else}
						Administrator nie skonfigurował jeszcze wymaganej roli Discord. Skontaktuj się z
						administratorem.
					{/if}
				</p>
				{#if authState.requiredRole}
					<p class="text-xs text-muted-foreground">
						Po nadaniu roli aktualizacja dostępu w aplikacji może potrwać do 60 sekund.
					</p>
				{/if}
			</div>
			<div class="flex flex-wrap items-center justify-center gap-2">
				<Button onclick={loadAuth}>
					<RefreshCw aria-hidden="true" />
					Sprawdź ponownie
				</Button>
				<Button href="/auth/logout" data-sveltekit-reload>
					<LogOut aria-hidden="true" />
					Wyloguj z Discorda
				</Button>
			</div>
		</section>
	{/if}
</div>
