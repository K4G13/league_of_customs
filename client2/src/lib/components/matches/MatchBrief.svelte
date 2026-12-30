<script lang="ts">
	import { CalendarClock, Clock, Eye, EyeOff, Trophy } from '@lucide/svelte';
	import { championIconUrl } from '#lib/assets.js';
	import { getChampionName } from '#lib/champions.svelte.js';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import type { MatchSummary } from '#lib/types.js';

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
			: '—',
	);

	const formattedDuration = $derived(
		match.duration != null
			? `${Math.floor(match.duration / 60)}:${String(match.duration % 60).padStart(2, '0')}`
			: '—',
	);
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
			class="flex min-w-16 items-center justify-center gap-1 text-sm font-semibold tabular-nums lg:justify-self-center"
			aria-label={`Wynik zabójstw: ${blueKills} do ${redKills}`}
		>
			<span class={blueWon ? 'text-emerald-600 dark:text-emerald-400' : 'text-foreground'}>
				{blueKills}
			</span>
			<span class="text-muted-foreground">:</span>
			<span class={redWon ? 'text-emerald-600 dark:text-emerald-400' : 'text-foreground'}>
				{redKills}
			</span>
		</div>

		<div class="flex flex-wrap items-center gap-2 lg:justify-self-end">
			<div
				class={`flex items-center gap-1.5 rounded-md border px-1.5 py-1 transition-colors ${
					blueWon ? 'border-emerald-500/40 bg-emerald-500/10' : 'border-transparent'
				}`}
				aria-label={blueWon ? 'Drużyna niebieska — wygrana' : 'Drużyna niebieska — przegrana'}
			>
				{#if blueWon}
					<Trophy
						class="size-3.5 shrink-0 text-emerald-600 dark:text-emerald-400"
						aria-hidden="true"
					/>
				{/if}
				<div class="flex items-center gap-1">
					{#each blueTeam as player (player.pid)}
						<img
							src={championIconUrl(player.champ)}
							alt={getChampionName(player.champ)}
							title={`${getChampionName(player.champ)} — ${player.name}`}
							loading="lazy"
							class="size-8 rounded-md border object-cover"
						/>
					{/each}
				</div>
			</div>

			<span class="text-xs font-semibold tracking-wider text-muted-foreground uppercase">vs</span>

			<div
				class={`flex items-center gap-1.5 rounded-md border px-1.5 py-1 transition-colors ${
					redWon ? 'border-emerald-500/40 bg-emerald-500/10' : 'border-transparent'
				}`}
				aria-label={redWon ? 'Drużyna czerwona — wygrana' : 'Drużyna czerwona — przegrana'}
			>
				<div class="flex items-center gap-1">
					{#each redTeam as player (player.pid)}
						<img
							src={championIconUrl(player.champ)}
							alt={getChampionName(player.champ)}
							title={`${getChampionName(player.champ)} — ${player.name}`}
							loading="lazy"
							class="size-8 rounded-md border object-cover"
						/>
					{/each}
				</div>
				{#if redWon}
					<Trophy
						class="size-3.5 shrink-0 text-emerald-600 dark:text-emerald-400"
						aria-hidden="true"
					/>
				{/if}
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
