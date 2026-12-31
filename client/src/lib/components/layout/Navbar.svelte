<script lang="ts">
	import { page } from '$app/state';
	import {
		BarChart3,
		Eye,
		History,
		LogOut,
		Moon,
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
		{ href: '/teams', label: 'Teams maker', icon: Users },
		{ href: '/settings', label: 'Ustawienia', icon: Settings },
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
		class="mx-auto flex h-14 max-w-6xl items-center gap-6 px-4 sm:px-6"
	>
		<Logotype class="w-24 hover:text-[#C79B3B]"/>

		<ConnectorIndicator />

		<div class="flex items-center gap-1.5 overflow-x-auto">
			{#each navItems as item (item.href)}
				<Button
					href={item.href}
					variant={'ghost'}
					class={cn("poppins border border-transparent",currentPath === item.href ? 'border-border' : undefined)}
					size="sm"
					aria-current={currentPath === item.href ? 'page' : undefined}
				>
					<!-- <item.icon aria-hidden="true" /> -->
					<span class="hidden sm:inline">{item.label}</span>
				</Button>
			{/each}
		</div>

		<div class="ml-auto flex shrink-0 items-center gap-2 poppins">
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
						<span class="hidden md:inline">Widok: User</span>
					{:else}
						<Shield aria-hidden="true" />
						<span class="hidden md:inline">Admin</span>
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
						<span class="max-w-32 truncate font-medium sm:max-w-44">{displayNick}</span>
					</div>
					<Button
						href="/auth/logout"
						data-sveltekit-reload
						variant="ghost"
						size="icon-sm"
						class="h-full w-8 rounded-none border-l hover:bg-accent hover:text-accent-foreground dark:border-input dark:hover:bg-input/50 opacity-30 hover:opacity-100"
						aria-label="Wyloguj z Discorda"
						title="Wyloguj z Discorda"
					>
						<LogOut aria-hidden="true" />
					</Button>
				</div>

			{:else}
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
