<script lang="ts">
	import { onMount } from 'svelte';
	import {
		ArrowDown,
		ArrowUp,
		CalendarDays,
		Download,
		Eye,
		EyeOff,
		Plus,
		RefreshCw,
	} from '@lucide/svelte';
	import {
		authState,
		getActiveMatches,
		getEffectiveUser,
		importMatchById,
		importRecentMatches,
		refreshMatches,
		setMatchExcluded,
	} from '#lib/auth.svelte.js';
	import { loadChampionData } from '#lib/champions.svelte.js';
	import { connectorState } from '#lib/connector.svelte.js';
	import MatchBrief from '#lib/components/matches/MatchBrief.svelte';
	import MatchDetailsDialog from '#lib/components/matches/MatchDetailsDialog.svelte';
	import SquadBadge from '#lib/components/matches/SquadBadge.svelte';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Card, CardContent } from '#lib/components/ui/card/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { groupSessions } from '#lib/sessions.js';
	import { nextSort, sortRows, type SortState } from '#lib/sorting.js';
	import type { MatchSummary } from '#lib/types.js';

	type MatchSortField = 'date' | 'duration' | 'kills';

	const sortOptions: { field: MatchSortField; label: string }[] = [
		{ field: 'date', label: 'Data' },
		{ field: 'duration', label: 'Czas' },
		{ field: 'kills', label: 'Zabójstwa' },
	];

	let refreshing = $state(false);
	let refreshError = $state('');
	let selectedMatch = $state<MatchSummary | null>(null);
	let manualMatchId = $state('');
	let showExcluded = $state(false);
	let togglingExcludeId = $state<string | null>(null);
	let sort = $state<SortState<MatchSortField>>({
		field: 'date',
		direction: 'desc',
	});

	const viewUser = $derived(getEffectiveUser());

	async function handleAddMatch(event: SubmitEvent) {
		event.preventDefault();
		const ok = await importMatchById(manualMatchId);
		if (ok) manualMatchId = '';
	}

	async function handleToggleExclude(match: MatchSummary) {
		togglingExcludeId = match.id;
		refreshError = '';
		try {
			await setMatchExcluded(match.id, !match.excluded);
		} catch (error) {
			refreshError =
				error instanceof Error ? error.message : 'Nie udało się zmienić statusu meczu.';
		} finally {
			togglingExcludeId = null;
		}
	}

	function totalKills(match: MatchSummary): number {
		return (match.players ?? []).reduce((sum, player) => sum + (player.k ?? 0), 0);
	}

	function sortMatchList(matches: readonly MatchSummary[]): MatchSummary[] {
		return sortRows(matches, sort, (match, field) => {
			if (field === 'date') return match.date ?? 0;
			if (field === 'duration') return match.duration ?? 0;
			return totalKills(match);
		});
	}

	const activeMatches = $derived(getActiveMatches());
	const excludedCount = $derived(authState.matches.length - activeMatches.length);
	const displayedMatches = $derived(
		viewUser.admin && showExcluded ? authState.matches : activeMatches,
	);

	const sessions = $derived.by(() => {
		const grouped = groupSessions(displayedMatches);
		const ordered =
			sort.field === 'date' && sort.direction === 'asc' ? [...grouped].reverse() : grouped;

		return ordered.map((session) => ({
			...session,
			squads: session.squads.map((squad) => ({
				...squad,
				matches: sortMatchList(squad.matches),
			})),
		}));
	});

	function handleSort(field: MatchSortField) {
		sort = nextSort(sort, field, 'desc');
	}

	function formatSessionDate(timestamp: number): string {
		if (!timestamp) return 'Nieznana data';
		return new Date(timestamp).toLocaleDateString('pl-PL', {
			weekday: 'long',
			day: '2-digit',
			month: '2-digit',
			year: 'numeric',
		});
	}

	function matchLabel(count: number): string {
		if (count === 1) return '1 mecz';
		const last = count % 10;
		const lastTwo = count % 100;
		if (last >= 2 && last <= 4 && (lastTwo < 12 || lastTwo > 14)) {
			return `${count} mecze`;
		}
		return `${count} meczów`;
	}

	onMount(() => {
		void loadChampionData();
	});

	async function handleRefresh() {
		refreshing = true;
		refreshError = '';
		try {
			await refreshMatches();
		} catch (error) {
			refreshError =
				error instanceof Error ? error.message : 'Nie udało się odświeżyć listy meczów.';
		} finally {
			refreshing = false;
		}
	}
</script>

<section class="space-y-6">
	<div class="flex flex-wrap items-center justify-between gap-3">
		<div class="flex items-center gap-2.5">
			<h1 class="text-2xl font-semibold tracking-tight">Historia meczów</h1>
			<span class="rounded-md border bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">
				{activeMatches.length}
			</span>
		</div>

		<div class="flex flex-wrap items-center gap-2">
			<div class="flex items-center gap-1.5" role="group" aria-label="Sortowanie meczów">
				{#each sortOptions as option (option.field)}
					<Button
						size="sm"
						variant={sort.field === option.field ? 'secondary' : 'outline'}
						class={sort.field === option.field ? 'border border-foreground/30' : undefined}
						aria-pressed={sort.field === option.field}
						onclick={() => handleSort(option.field)}
					>
						{option.label}
						{#if sort.field === option.field}
							{#if sort.direction === 'asc'}
								<ArrowUp aria-hidden="true" />
							{:else}
								<ArrowDown aria-hidden="true" />
							{/if}
						{/if}
					</Button>
				{/each}
			</div>

			<Button size="sm" disabled={refreshing || authState.importing} onclick={handleRefresh}>
				<RefreshCw class={refreshing ? 'animate-spin' : undefined} aria-hidden="true" />
				Odśwież
			</Button>

			{#if viewUser.admin && excludedCount > 0}
				<Button
					size="sm"
					variant={showExcluded ? 'secondary' : 'outline'}
					class={showExcluded ? 'border border-foreground/30' : undefined}
					aria-pressed={showExcluded}
					onclick={() => (showExcluded = !showExcluded)}
				>
					{#if showExcluded}
						<Eye aria-hidden="true" />
					{:else}
						<EyeOff aria-hidden="true" />
					{/if}
					Wykluczone ({excludedCount})
				</Button>
			{/if}
		</div>
	</div>

	<Card class="py-4">
		<CardContent class="flex flex-col gap-3 px-4">
			<div class="flex flex-col gap-2.5 sm:flex-row sm:items-center">
				<Button
					variant={connectorState.status === 'connected' ? 'default' : 'outline'}
					disabled={authState.importing}
					onclick={importRecentMatches}
				>
					<Download class={authState.importing ? 'animate-bounce' : undefined} aria-hidden="true" />
					Pobierz nowe mecze
				</Button>

				<form class="flex flex-1 items-center gap-2" onsubmit={handleAddMatch}>
					<Input
						bind:value={manualMatchId}
						disabled={authState.importing}
						placeholder="ID meczu (np. 1234567890)"
						aria-label="ID meczu do dodania"
						class="max-w-xs"
					/>
					<Button
						type="submit"
						disabled={authState.importing || !manualMatchId.trim()}
					>
						<Plus aria-hidden="true" />
						Dodaj
					</Button>
				</form>

				{#if connectorState.status === 'connected'}
					<Badge variant="success" class="self-start sm:self-center">Connector połączony</Badge>
				{:else if connectorState.status === 'no_lol'}
					<Badge variant="secondary" class="self-start sm:self-center">Brak klienta LoL</Badge>
				{:else}
					<Badge variant="outline" class="self-start text-muted-foreground sm:self-center">
						Connector offline
					</Badge>
				{/if}
			</div>

			{#if authState.importStatus}
				<p
					role="status"
					class={authState.importIsError
						? 'text-xs text-destructive'
						: 'text-xs text-muted-foreground'}
				>
					{authState.importStatus}
				</p>
			{/if}
		</CardContent>
	</Card>

	{#if refreshError}
		<p class="text-sm text-destructive" role="alert">{refreshError}</p>
	{/if}

	{#if sessions.length === 0}
		<div class="rounded-lg border bg-card p-6 text-center text-sm text-muted-foreground">
			Brak meczów w bazie danych.
		</div>
	{:else}
		<div class="space-y-8">
			{#each sessions as session (session.date)}
				<section class="space-y-4">
					<header class="flex items-center gap-3">
						<div class="inline-flex shrink-0 items-center gap-2 text-sm font-semibold">
							<CalendarDays class="size-4 text-muted-foreground" aria-hidden="true" />
							<span class="capitalize">{formatSessionDate(session.date)}</span>
						</div>
						<span class="shrink-0 rounded-md border bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">
							{matchLabel(session.matchCount)}
						</span>
						<div class="h-px flex-1 bg-border" aria-hidden="true"></div>
					</header>

					<div class="space-y-4">
						{#each session.squads as squad, squadIndex (`${session.date}-${squad.name}`)}
							<div class="space-y-2.5 border-l-2 border-border pl-3.5 sm:pl-4">
								<SquadBadge
									{squad}
									matchCountLabel={matchLabel(squad.matches.length)}
									compareTo={session.squads.length > 1
										? session.squads[squadIndex > 0 ? squadIndex - 1 : 1]
										: null}
								/>

								<div class="space-y-2.5">
									{#each squad.matches as match (match.id)}
										<MatchBrief
											{match}
											canManage={Boolean(viewUser.admin)}
											toggling={togglingExcludeId === match.id}
											onToggleExclude={handleToggleExclude}
											onSelect={(clicked) => (selectedMatch = clicked)}
										/>
									{/each}
								</div>
							</div>
						{/each}
					</div>
				</section>
			{/each}
		</div>
	{/if}
</section>

{#if selectedMatch}
	<MatchDetailsDialog
		match={authState.matches.find((item) => item.id === selectedMatch?.id) ?? selectedMatch}
		canManage={Boolean(viewUser.admin)}
		toggling={togglingExcludeId === selectedMatch.id}
		onToggleExclude={handleToggleExclude}
		onClose={() => (selectedMatch = null)}
	/>
{/if}
