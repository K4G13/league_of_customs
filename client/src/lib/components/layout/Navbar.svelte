<script lang="ts">
	import { page } from '$app/state';
	import {
		BarChart3,
		Eye,
		History,
		LogOut,
		Moon,
		Plug,
		Settings,
		Shield,
		Sun,
		Swords,
		Users,
	} from '@lucide/svelte';
	import { discordAvatarUrl, discordDefaultAvatarUrl } from '#lib/assets.js';
	import { authState, getCurrentMember } from '#lib/auth.svelte.js';
	import ConnectorIndicator from '#lib/components/layout/ConnectorIndicator.svelte';
	import DiscordIcon from '#lib/components/shared/DiscordIcon.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import { themeState, toggleTheme } from '#lib/theme.svelte.js';
    import { cn } from '#lib/utils.ts';
    import Logotype from '../shared/Logotype.svelte';

	const navItems = [
		{ href: '/', label: 'Historia', icon: History },
		{ href: '/statistics', label: 'Statystyki', icon: BarChart3 },
		{ href: '/teams', label: 'Team builder', icon: Users },
		{ href: '/teams/series', label: 'Serie', icon: Swords },
		{ href: '/connector', label: 'Connector', icon: Plug },
	] as const;

	const currentPath = $derived(page.url.pathname);
	const isDark = $derived(themeState.current === 'dark');
	const currentMember = $derived(getCurrentMember());
	const displayNick = $derived(currentMember?.nick || 'Użytkownik Discord');

	let avatarFailed = $state(false);
	const avatarSrc = $derived(
		!avatarFailed
			? currentMember?.avatarUrl ||
				(authState.user.id
					? discordAvatarUrl(authState.user.id, currentMember?.discordAvatar)
					: discordDefaultAvatarUrl(null))
			: discordDefaultAvatarUrl(authState.user.id),
	);

	$effect(() => {
		currentMember?.avatarUrl;
		currentMember?.discordAvatar;
		avatarFailed = false;
	});
</script>

<header
	class="sticky top-0 z-50 w-full border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60"
>
	<nav
		aria-label="Główna nawigacja"
		class="mx-auto flex min-h-14 max-w-6xl flex-wrap items-center gap-x-2 gap-y-2 px-4 py-2 sm:h-14 sm:flex-nowrap sm:gap-2.5 sm:py-0 lg:gap-4 sm:px-6"
	>
		<Logotype class="h-auto w-20 shrink-0 hover:text-[#C79B3B] sm:w-24"/>

		<ConnectorIndicator />

		<div class="order-3 flex w-full shrink-0 items-center justify-center gap-1.5 sm:order-none sm:w-auto sm:justify-start">
			{#each navItems as item (item.href)}
				<Button
					href={item.href}
					variant={'ghost'}
					class={cn('poppins border border-transparent', currentPath === item.href ? 'border-border' : undefined)}
					size="sm"
					aria-label={item.label}
					aria-current={currentPath === item.href ? 'page' : undefined}
				>
					<!-- <item.icon aria-hidden="true" /> -->
					<span class="hidden lg:inline">{item.label}</span>
				</Button>
			{/each}
		</div>

		<div class="order-2 ml-auto flex shrink-0 items-center gap-2 sm:order-none">
			{#if authState.user.admin}
				<Button
					size="sm"
					variant={authState.previewAsMember ? 'secondary' : 'ghost'}
					class={authState.previewAsMember ? 'border border-amber-500/50 text-amber-700 dark:text-amber-400' : undefined}
					aria-pressed={authState.previewAsMember}
					title={authState.previewAsMember
						? 'Wróć do widoku administratora'
						: 'Zobacz stronę jako zwykły użytkownik'}
					onclick={() => (authState.previewAsMember = !authState.previewAsMember)}
				>
					{#if authState.previewAsMember}
						<Eye aria-hidden="true" />
						<span class="hidden lg:inline">Widok: User</span>
					{:else}
						<Shield aria-hidden="true" />
						<span class="hidden lg:inline">Admin</span>
					{/if}
				</Button>
			{/if}

			{#if authState.loading}
				<span class="text-xs text-muted-foreground" role="status">Ładowanie…</span>
			{:else if authState.user.id}
				<div
					class="flex h-8 items-center overflow-hidden rounded-md border text-sm shadow-xs dark:border-input"
				>
					<div class="flex h-full min-w-0 items-center gap-2 px-2.5" title={displayNick}>
						<img
							src={avatarSrc}
							alt=""
							class="size-6 shrink-0 rounded-full object-cover"
							onerror={() => (avatarFailed = true)}
						/>
						<span class="max-w-24 truncate font-medium sm:max-w-32">{displayNick}</span>
					</div>
					<Button
						href="/settings"
						variant="ghost"
						size="icon-sm"
						class="h-full w-8 rounded-none border-l opacity-70 hover:bg-accent hover:text-accent-foreground hover:opacity-100 dark:border-input dark:hover:bg-input/50"
						aria-label="Ustawienia"
						aria-current={currentPath === '/settings' ? 'page' : undefined}
						title="Ustawienia"
					>
						<Settings aria-hidden="true" />
					</Button>
					<Button
						href="/auth/logout"
						data-sveltekit-reload
						variant="ghost"
						size="icon-sm"
						class="h-full w-8 rounded-none border-l opacity-30 hover:bg-accent hover:text-accent-foreground hover:opacity-100 dark:border-input dark:hover:bg-input/50"
						aria-label="Wyloguj z Discorda"
						title="Wyloguj z Discorda"
						onclick={(event: MouseEvent) => {
							if (!window.confirm('Czy na pewno chcesz się wylogować?')) {
								event.preventDefault();
							}
						}}
					>
						<LogOut aria-hidden="true" />
					</Button>
				</div>

			{:else}
				<Button
					href="/settings"
					variant="ghost"
					size="icon-sm"
					aria-label="Ustawienia"
					aria-current={currentPath === '/settings' ? 'page' : undefined}
					title="Ustawienia"
				>
					<Settings aria-hidden="true" />
				</Button>
				<Button href="/auth/login" data-sveltekit-reload size="sm">
					<DiscordIcon />
					<span class="hidden sm:inline">Zaloguj</span>
				</Button>
			{/if}

		</div>

	</nav>

	{#if authState.user.admin && authState.previewAsMember}
		<div
			role="status"
			class="border-b border-amber-500/30 bg-amber-500/10 px-4 py-2 text-xs text-amber-800 dark:text-amber-300"
		>
			<div class="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2">
				<span class="inline-flex items-center gap-1.5 justify-center">
					<Eye class="size-3.5" aria-hidden="true" />
					Podgląd jako zwykły użytkownik - elementy administratora są ukryte.
				</span>
			</div>
		</div>
	{/if}
</header>
