<script lang="ts">
	import { CalendarClock, Clock, Eye, EyeOff, Trophy } from '@lucide/svelte';
	import {
		championIconUrl,
		discordAvatarUrl,
		discordDefaultAvatarUrl,
		profileIconUrl,
	} from '#lib/assets.js';
	import { authState } from '#lib/auth.svelte.js';
	import { championState, getChampionName } from '#lib/champions.svelte.js';
	import { preferencesState } from '#lib/preferences.svelte.js';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import type { MatchSummary } from '#lib/types.js';
    import { cn } from '#lib/utils.ts';

	let {
		match,
		onSelect,
		canManage = false,
		toggling = false,
		onToggleExclude = undefined,
	}: {
		match: MatchSummary;
		onSelect?: (match: MatchSummary) => void;
		canManage?: boolean;
		toggling?: boolean;
		onToggleExclude?: ((match: MatchSummary) => void) | undefined;
	} = $props();

	const blueTeam = $derived((match.players ?? []).filter((player) => player.team === 100));
	const redTeam = $derived((match.players ?? []).filter((player) => player.team === 200));

	const blueWon = $derived(blueTeam.some((player) => player.win));
	const redWon = $derived(redTeam.some((player) => player.win));

	const blueKills = $derived(blueTeam.reduce((sum, player) => sum + (player.k ?? 0), 0));
	const redKills = $derived(redTeam.reduce((sum, player) => sum + (player.k ?? 0), 0));

	const formattedDateTime = $derived(
		match.date
			? new Date(match.date).toLocaleString('pl-PL', {
					day: '2-digit',
					month: '2-digit',
					year: 'numeric',
					hour: '2-digit',
					minute: '2-digit',
				})
			: '-',
	);

	const formattedDuration = $derived(
		match.duration != null
			? `${Math.floor(match.duration / 60)}:${String(match.duration % 60).padStart(2, '0')}`
			: '-',
	);

	function playerAvatarSources(player: {
		key?: string;
		name: string;
		avatar?: number | null;
	}): string[] {
		const member = authState.members.find(
			(m) => m.id === player.key || m.puuid === player.key || m.nick === player.name,
		);
		const icon = profileIconUrl(championState.version, player.avatar);
		const discord = member?.id && member.discordAvatar
			? discordAvatarUrl(member.id, member.discordAvatar)
			: member?.avatarUrl && !member.avatarUrl.includes('/embed/avatars/')
				? member.avatarUrl
				: discordDefaultAvatarUrl(member?.id);

		if (preferencesState.playerDisplayMode === 'league') return icon ? [icon] : [];
		if (preferencesState.playerDisplayMode === 'discord') return [discord];
		return member?.id ? [discord] : icon ? [icon] : [];
	}
</script>

<div
	class={`flex items-stretch gap-2 ${match.excluded ? 'opacity-65' : ''}`}
>
	<button
		type="button"
		onclick={() => onSelect?.(match)}
		class={`grid min-w-0 flex-1 cursor-pointer grid-cols-1 items-center gap-3 rounded-lg border bg-card px-4 py-3 text-left text-card-foreground shadow-xs transition-colors hover:bg-accent/50 lg:grid-cols-[1fr_auto_1fr] ${
			match.excluded ? 'border-dashed' : ''
		}`}
	>
		<div class="flex flex-wrap items-center gap-4 text-sm tabular-nums lg:justify-self-start">
			<span class="inline-flex items-center gap-1.5 font-medium">
				<CalendarClock class="size-4 text-muted-foreground" aria-hidden="true" />
				{formattedDateTime}
			</span>
			<span class="inline-flex items-center gap-1.5 text-muted-foreground">
				<Clock class="size-4" aria-hidden="true" />
				{formattedDuration}
			</span>
			{#if match.excluded}
				<Badge variant="secondary">Wykluczony</Badge>
			{/if}
		</div>

		<div
			class="flex min-w-16 items-center justify-center gap-2 tabular-nums lg:justify-self-center text-xl"
			aria-label={`Wynik zabójstw: ${blueKills} do ${redKills}`}
		>
			<span class={blueWon ? 'font-bold' : 'text-muted-foreground'}>
				{blueKills}
			</span>
			<span class="text-muted-foreground">|</span>
			<span class={redWon ? 'font-bold' : 'text-muted-foreground'}>
				{redKills}
			</span>
		</div>

		<div class="flex flex-wrap items-center gap-2 lg:justify-self-end">
			<div
				class={cn(
					'flex items-center gap-1.5 rounded-md px-1.5 py-1 transition-all duration-300',
					blueWon && [
						'border',
						'bg-gradient-to-r from-emerald-500/30 to-green-500/15',
						'dark:bg-gradient-to-r dark:from-lime-500/15 dark:to-lime-500/10'
					]
				)}
				aria-label={blueWon ? 'Drużyna niebieska — wygrana' : 'Drużyna niebieska — przegrana'}
			>
				<div class="flex items-center gap-1.5">
					{#each blueTeam as player (player.pid)}
						<div class="relative">
							<img
								src={championIconUrl(player.champ)}
								alt={getChampionName(player.champ)}
								title={`${getChampionName(player.champ)} — ${player.name}`}
								loading="lazy"
								class="size-8 rounded-md border object-cover"
							/>
							<div class="absolute -top-1.5 -right-1.5 flex -space-x-1">
								{#each playerAvatarSources(player) as avatarSrc (avatarSrc)}
									<img
										src={avatarSrc}
										alt={player.name}
										title={player.name}
										loading="lazy"
										class="size-4 rounded-full border bg-background object-cover shadow-xs"
									/>
								{/each}
							</div>
						</div>
					{/each}
				</div>
			</div>

			<span class="text-xs font-semibold tracking-wider text-muted-foreground uppercase">vs</span>

			<div
				class={cn(
					'flex items-center gap-1.5 rounded-md px-1.5 py-1 transition-all duration-300',
					redWon && [
						'border',
						'bg-gradient-to-r from-emerald-500/30 to-green-500/15',
						'dark:bg-gradient-to-r dark:from-lime-500/15 dark:to-lime-500/10'
					]
				)}
				aria-label={redWon ? 'Drużyna czerwona — wygrana' : 'Drużyna czerwona — przegrana'}
			>
				<div class="flex items-center gap-1.5">
					{#each redTeam as player (player.pid)}
						<div class="relative">
							<img
								src={championIconUrl(player.champ)}
								alt={getChampionName(player.champ)}
								title={`${getChampionName(player.champ)} — ${player.name}`}
								loading="lazy"
								class="size-8 rounded-md border object-cover"
							/>
							<div class="absolute -top-1.5 -right-1.5 flex -space-x-1">
								{#each playerAvatarSources(player) as avatarSrc (avatarSrc)}
									<img
										src={avatarSrc}
										alt={player.name}
										title={player.name}
										loading="lazy"
										class="size-4 rounded-full border bg-background object-cover shadow-xs"
									/>
								{/each}
							</div>
						</div>
					{/each}
				</div>
			</div>
		</div>
	</button>

	{#if canManage && onToggleExclude}
		<div class="flex shrink-0 items-center">
			<Button
				size="icon-sm"
				disabled={toggling}
				aria-label={match.excluded ? `Przywróć mecz ${match.id}` : `Wyklucz mecz ${match.id}`}
				title={match.excluded
					? 'Przywróć mecz do historii i statystyk'
					: 'Wyklucz mecz (zostaje w bazie, ale nie jest liczony)'}
				onclick={() => onToggleExclude(match)}
			>
				{#if match.excluded}
					<Eye aria-hidden="true" />
				{:else}
					<EyeOff aria-hidden="true" />
				{/if}
			</Button>
		</div>
	{/if}
</div>
