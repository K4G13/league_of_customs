<script lang="ts">
	import {
		discordAvatarUrl,
		discordDefaultAvatarUrl,
		profileIconUrl,
	} from '#lib/assets.js';
	import { championState } from '#lib/champions.svelte.js';
	import { preferencesState } from '#lib/preferences.svelte.js';
	import type { Member } from '#lib/types.js';
	import { cn } from '#lib/utils.js';

	export interface PlayerIdentityData {
		key: string;
		name?: string | null;
		avatar?: number | null;
		discordId?: string | null;
		discordNick?: string | null;
		discordAvatar?: string | null;
		discordAvatarUrl?: string | null;
	}

	let {
		player,
		members = [],
		onSelect = undefined,
		size = 'md',
		class: className,
	}: {
		player: PlayerIdentityData;
		members?: readonly Member[];
		onSelect?: ((playerKey: string) => void) | undefined;
		size?: 'sm' | 'md';
		class?: string;
	} = $props();

	const linkedMember = $derived(
		player.discordId
			? null
			: members.find((member) => Boolean(member.puuid && member.puuid === player.key)) ?? null,
	);

	const discordId = $derived(player.discordId ?? linkedMember?.id ?? null);
	const discordNick = $derived(player.discordNick ?? linkedMember?.nick ?? null);
	const discordAvatar = $derived(player.discordAvatar ?? linkedMember?.discordAvatar ?? null);
	const discordAvatarFull = $derived(player.discordAvatarUrl ?? linkedMember?.avatarUrl ?? null);

	const leagueName = $derived(player.name ?? null);
	const hasDiscord = $derived(Boolean(discordId || discordNick));
	const hasLeague = $derived(Boolean(leagueName));

	const showDiscord = $derived(
		hasDiscord && (preferencesState.playerDisplayMode !== 'league' || !hasLeague),
	);
	const showLeague = $derived(
		hasLeague && (preferencesState.playerDisplayMode !== 'discord' || !hasDiscord),
	);

	let discordImgFailed = $state(false);
	const discordSrc = $derived(
		!discordImgFailed
			? discordAvatarFull ||
				(discordId ? discordAvatarUrl(discordId, discordAvatar) : discordDefaultAvatarUrl(null))
			: discordDefaultAvatarUrl(discordId),
	);

	$effect(() => {
		discordAvatarFull;
		discordAvatar;
		discordImgFailed = false;
	});

	const lolIconSrc = $derived(profileIconUrl(championState.version, player.avatar));
	const avatarClass = $derived(size === 'sm' ? 'size-5' : 'size-7');
</script>

{#snippet content()}
	<span class={cn('inline-flex min-w-0 items-center gap-2 text-left align-middle', className)}>
		{#if showDiscord && showLeague}
			<img
				src={discordSrc}
				alt=""
				class={cn(avatarClass, 'shrink-0 rounded-full border object-cover')}
				onerror={() => (discordImgFailed = true)}
			/>

			<span class="min-w-0 truncate font-medium leading-tight">
				{discordNick || 'Użytkownik Discord'}
				<span class="mx-1 text-muted-foreground">/</span>
				<span class="text-foreground/70">
					{leagueName ?? 'Nieznany gracz'}
				</span>
			</span>
		{:else if showDiscord}
			<img
				src={discordSrc}
				alt=""
				class={cn(avatarClass, 'shrink-0 rounded-full border object-cover')}
				onerror={() => (discordImgFailed = true)}
			/>

			<span class="min-w-0 truncate font-medium leading-tight">
				{discordNick || 'Użytkownik Discord'}
			</span>
		{:else if showLeague}
			{#if lolIconSrc}
				<img
					src={lolIconSrc}
					alt=""
					class={cn(avatarClass, 'shrink-0 rounded-full border object-cover')}
				/>
			{:else}
				<span
					class={cn(
						avatarClass,
						'flex shrink-0 items-center justify-center rounded-full border bg-muted text-[10px] font-semibold',
					)}
					aria-hidden="true"
				>
					{(leagueName ?? '?').charAt(0).toUpperCase()}
				</span>
			{/if}

			<span class="min-w-0 truncate font-medium leading-tight">
				{leagueName ?? 'Nieznany gracz'}
			</span>
		{/if}
	</span>
{/snippet}

{#if onSelect}
	<button
		type="button"
		onclick={() => onSelect(player.key)}
		class="inline-flex min-w-0 max-w-full cursor-pointer items-center rounded-sm text-left transition-opacity hover:opacity-80 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
	>
		{@render content()}
	</button>
{:else}
	{@render content()}
{/if}
