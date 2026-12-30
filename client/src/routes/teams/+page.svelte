<script lang="ts">
	import {
		ArrowDown,
		ArrowUp,
		Crown,
		RotateCcw,
		Shuffle,
		UserPlus,
		X,
	} from '@lucide/svelte';
	import { authState, getActiveMatches } from '#lib/auth.svelte.js';
	import { rankPlayers } from '#lib/game-data.js';
	import PlayerIdentity from '#lib/components/shared/PlayerIdentity.svelte';
	import SearchInput from '#lib/components/shared/SearchInput.svelte';
	import SearchableSelect, {
		type SelectOption,
	} from '#lib/components/shared/SearchableSelect.svelte';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import {
		Card,
		CardContent,
		CardDescription,
		CardHeader,
		CardTitle,
	} from '#lib/components/ui/card/index.js';
	import { sortRows, type SortDirection } from '#lib/sorting.js';

	type TeamPlayerSortField = 'nick' | 'name' | 'discord' | 'games' | 'rating';

	interface DraftCandidate {
		id: string;
		key: string;
		name: string | null;
		avatar: number | null;
		discordId: string | null;
		discordNick: string | null;
		discordAvatar: string | null;
		discordAvatarUrl: string | null;
		games: number;
		rating: number;
	}

	interface DraftEntry extends DraftCandidate {
		zone: 0 | 1 | 2;
		captain: boolean;
	}

	const sortFieldOptions: SelectOption<TeamPlayerSortField>[] = [
		{ value: 'nick', label: 'Nick (domyślnie)', searchText: 'nick nazwa' },
		{ value: 'name', label: 'Nick LoL', searchText: 'lol league' },
		{ value: 'discord', label: 'Nick Discord', searchText: 'dc discord' },
		{ value: 'games', label: 'Liczba gier', searchText: 'mecze gry' },
		{ value: 'rating', label: 'Ranking (pkt)', searchText: 'punkty rating mmr' },
	];

	let search = $state('');
	let sortField = $state<TeamPlayerSortField>('rating');
	let sortDirection = $state<SortDirection>('desc');
	let selectedPlayers = $state<DraftCandidate[]>([]);
	let draftPlayers = $state<DraftEntry[]>([]);
	let statusMessage = $state('');
	let draggingId = $state<string | null>(null);
	let dropZoneHover = $state<0 | 1 | 2 | null>(null);

	const rankingByPuuid = $derived(
		new Map(rankPlayers(getActiveMatches()).map((player) => [player.key, player])),
	);

	const availablePlayers = $derived.by((): DraftCandidate[] => {
		const leaguePlayers: DraftCandidate[] = [...rankingByPuuid.values()].map((player) => {
			const member = authState.members.find((entry) => entry.puuid === player.key) ?? null;
			return {
				id: member?.id ?? `lol:${player.key}`,
				key: player.key,
				name: player.name,
				avatar: player.avatar,
				discordId: member?.id ?? null,
				discordNick: member?.nick ?? null,
				discordAvatar: member?.discordAvatar ?? null,
				discordAvatarUrl: member?.avatarUrl ?? null,
				games: player.games.length,
				rating: player.rating,
			};
		});

		const discordOnlyPlayers: DraftCandidate[] = authState.members
			.filter((member) => !member.puuid || !rankingByPuuid.has(member.puuid))
			.map((member) => ({
				id: member.id,
				key: member.puuid ?? `discord:${member.id}`,
				name: null,
				avatar: null,
				discordId: member.id,
				discordNick: member.nick || 'Użytkownik Discord',
				discordAvatar: member.discordAvatar,
				discordAvatarUrl: member.avatarUrl ?? null,
				games: 0,
				rating: 50,
			}));

		return [...leaguePlayers, ...discordOnlyPlayers];
	});

	const filteredPool = $derived.by(() => {
		const query = search.trim().toLocaleLowerCase('pl-PL');
		const candidates = availablePlayers.filter((player) => {
			if (selectedPlayers.some((selected) => selected.id === player.id)) return false;
			if (!query) return true;
			const haystack = `${player.discordNick ?? ''} ${player.name ?? ''}`.toLocaleLowerCase('pl-PL');
			return haystack.includes(query);
		});

		return sortRows(candidates, { field: sortField, direction: sortDirection }, (player, field) => {
			if (field === 'nick') return player.discordNick || player.name || '';
			if (field === 'name') return player.name || '';
			if (field === 'discord') return player.discordNick || '';
			if (field === 'games') return player.games;
			return player.rating;
		});
	});

	function addPlayer(player: DraftCandidate) {
		if (selectedPlayers.length >= 10) return;
		if (selectedPlayers.some((entry) => entry.id === player.id)) return;
		selectedPlayers = [...selectedPlayers, player];
		draftPlayers = [];
		statusMessage = '';
	}

	function removePlayer(id: string) {
		selectedPlayers = selectedPlayers.filter((player) => player.id !== id);
		draftPlayers = [];
		statusMessage = '';
	}

	function clearSelection() {
		selectedPlayers = [];
		draftPlayers = [];
		statusMessage = '';
	}

	function startDraft() {
		if (selectedPlayers.length !== 10) {
			statusMessage = 'Wybierz dokładnie 10 graczy, aby wylosować kapitanów.';
			return;
		}

		const shuffled = [...selectedPlayers];
		for (let i = shuffled.length - 1; i > 0; i -= 1) {
			const swapIndex = Math.floor(Math.random() * (i + 1));
			[shuffled[i], shuffled[swapIndex]] = [shuffled[swapIndex], shuffled[i]];
		}

		draftPlayers = shuffled.map((player, index) => ({
			...player,
			zone: index < 2 ? ((index + 1) as 1 | 2) : 0,
			captain: index < 2,
		}));
		statusMessage = 'Przeciągnij graczy między kolumnami lub kliknij ich, aby przypisać do drużyny.';
	}

	function movePlayer(playerId: string, destination: 0 | 1 | 2) {
		const target = draftPlayers.find((entry) => entry.id === playerId);
		if (!target || target.captain) return;

		if (destination !== 0 && target.zone !== destination) {
			const count = draftPlayers.filter((entry) => entry.zone === destination).length;
			if (count >= 5) return;
		}

		draftPlayers = draftPlayers.map((entry) =>
			entry.id === playerId ? { ...entry, zone: destination } : entry,
		);
	}

	function movePlayerByClick(player: DraftEntry) {
		if (player.captain) return;
		let destination: 0 | 1 | 2 = 0;
		if (player.zone === 0) {
			destination = draftPlayers.filter((entry) => entry.zone === 1).length < 5 ? 1 : 2;
		} else if (player.zone === 1) {
			destination = 2;
		} else {
			destination = 0;
		}
		movePlayer(player.id, destination);
	}

	function handleDragStart(event: DragEvent, player: DraftEntry) {
		if (player.captain) {
			event.preventDefault();
			return;
		}
		draggingId = player.id;
		event.dataTransfer?.setData('text/plain', player.id);
	}

	function handleDragEnd() {
		draggingId = null;
		dropZoneHover = null;
	}

	function handleDrop(event: DragEvent, zone: 0 | 1 | 2) {
		event.preventDefault();
		const id = event.dataTransfer?.getData('text/plain') || draggingId;
		if (id) movePlayer(id, zone);
		draggingId = null;
		dropZoneHover = null;
	}

	function playersInZone(zone: 0 | 1 | 2): DraftEntry[] {
		return draftPlayers
			.filter((entry) => entry.zone === zone)
			.sort((a, b) => Number(b.captain) - Number(a.captain) || b.rating - a.rating);
	}

	function teamAverage(zone: 1 | 2): string {
		const team = draftPlayers.filter((entry) => entry.zone === zone);
		if (!team.length) return '—';
		return (team.reduce((sum, entry) => sum + entry.rating, 0) / team.length).toFixed(1);
	}

	const zones = $derived(
		[
			{ id: 0 as const, title: 'Dostępni', accent: '' },
			{ id: 1 as const, title: 'Drużyna 1', accent: 'border-sky-500/40' },
			{ id: 2 as const, title: 'Drużyna 2', accent: 'border-rose-500/40' },
		].map((zone) => ({
			...zone,
			list: playersInZone(zone.id),
			average: zone.id === 1 || zone.id === 2 ? teamAverage(zone.id) : null,
		})),
	);
</script>

<section class="space-y-6">
	<div class="flex flex-wrap items-start justify-between gap-3">
		<div class="space-y-1">
			<h1 class="text-2xl font-semibold tracking-tight">Drużyny</h1>
			<p class="text-sm text-muted-foreground">
				Wybierz 10 graczy, wylosuj kapitanów i ułóż składy na customa.
			</p>
		</div>

		<div class="flex flex-wrap items-center gap-2">
			{#if selectedPlayers.length > 0}
				<Button size="sm" onclick={clearSelection}>
					<RotateCcw aria-hidden="true" />
					Wyczyść
				</Button>
			{/if}
			<Button
				size="sm"
				variant={selectedPlayers.length === 10 ? 'default' : 'outline'}
				disabled={selectedPlayers.length !== 10}
				onclick={startDraft}
			>
				<Shuffle aria-hidden="true" />
				Losuj kapitanów
			</Button>
		</div>
	</div>

	{#if authState.memberError}
		<p role="alert" class="text-sm text-destructive">{authState.memberError}</p>
	{/if}

	<!-- Wybrani gracze -->
	<Card>
		<CardHeader class="flex flex-row flex-wrap items-center justify-between gap-2">
			<div class="space-y-1">
				<CardTitle class="flex items-center gap-2">
					Wybrani gracze
					<Badge variant={selectedPlayers.length === 10 ? 'success' : 'secondary'}>
						{selectedPlayers.length} / 10
					</Badge>
				</CardTitle>
				<CardDescription>Kliknij gracza, aby usunąć go z poczekalni.</CardDescription>
			</div>
		</CardHeader>
		<CardContent>
			{#if selectedPlayers.length === 0}
				<p class="rounded-lg border border-dashed bg-muted/25 p-4 text-center text-xs text-muted-foreground">
					Dodaj 10 graczy z listy poniżej.
				</p>
			{:else}
				<div class="flex flex-wrap gap-2">
					{#each selectedPlayers as player (player.id)}
						<button
							type="button"
							onclick={() => removePlayer(player.id)}
							title={`Usuń ${player.discordNick ?? player.name ?? 'gracza'}`}
							class="inline-flex max-w-full cursor-pointer items-center gap-2 rounded-md border bg-background px-2.5 py-1.5 text-sm shadow-xs transition-colors hover:border-destructive/50 hover:bg-destructive/5"
						>
							<PlayerIdentity {player} members={authState.members} size="sm" />
							<span class="rounded bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground tabular-nums">
								{player.rating.toFixed(1)}
							</span>
							<X class="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
						</button>
					{/each}
				</div>
			{/if}
		</CardContent>
	</Card>

	<!-- Draft drużyn -->
	{#if statusMessage}
		<p role="status" class="text-sm text-muted-foreground">{statusMessage}</p>
	{/if}

	{#if draftPlayers.length > 0}
		<div class="grid gap-4 md:grid-cols-3">
			{#each zones as zone (zone.id)}
				<section
					aria-label={zone.title}
					ondragover={(event) => {
						event.preventDefault();
						dropZoneHover = zone.id;
					}}
					ondragleave={() => {
						if (dropZoneHover === zone.id) dropZoneHover = null;
					}}
					ondrop={(event) => handleDrop(event, zone.id)}
					class={`flex min-h-72 flex-col gap-3 rounded-xl border bg-card p-4 shadow-xs transition-colors ${zone.accent} ${
						dropZoneHover === zone.id ? 'bg-accent/50 ring-2 ring-ring/40' : ''
					}`}
				>
					<header class="flex items-center justify-between gap-2 border-b pb-2.5">
						<div class="flex items-center gap-2">
							<h2 class="text-sm font-semibold">{zone.title}</h2>
							<Badge variant="secondary">{zone.list.length}{zone.id > 0 ? ' / 5' : ''}</Badge>
						</div>
						{#if zone.average !== null}
							<span class="text-xs text-muted-foreground tabular-nums">
								Śr. {zone.average}
							</span>
						{/if}
					</header>

					<div class="space-y-2">
						{#each zone.list as entry (entry.id)}
							<button
								type="button"
								draggable={!entry.captain}
								disabled={entry.captain}
								ondragstart={(event) => handleDragStart(event, entry)}
								ondragend={handleDragEnd}
								onclick={() => movePlayerByClick(entry)}
								class={`flex w-full items-center justify-between gap-2 rounded-lg border bg-background p-2.5 text-left text-sm shadow-xs transition-colors ${
									entry.captain
										? 'cursor-default border-amber-500/40 bg-amber-500/5'
										: 'cursor-grab hover:bg-accent/50 active:cursor-grabbing'
								}`}
							>
								<PlayerIdentity player={entry} members={authState.members} size="sm" />
								<div class="flex shrink-0 items-center gap-1.5">
									<span class="text-xs text-muted-foreground tabular-nums">
										{entry.rating.toFixed(1)}
									</span>
									{#if entry.captain}
										<Badge variant="outline" class="border-amber-500/40 text-amber-700 dark:text-amber-400">
											<Crown aria-hidden="true" />
											Kapitan
										</Badge>
									{/if}
								</div>
							</button>
						{:else}
							<p class="rounded-lg border border-dashed p-4 text-center text-xs text-muted-foreground">
								Przeciągnij tu gracza
							</p>
						{/each}
					</div>
				</section>
			{/each}
		</div>
	{/if}

	<!-- Pula graczy z wyszukiwarką i sortowaniem -->
	<Card>
		<CardHeader class="space-y-3">
			<div class="flex flex-wrap items-center justify-between gap-2">
				<div class="space-y-1">
					<CardTitle class="flex items-center gap-2">
						Pula graczy
						<Badge variant="secondary">{filteredPool.length}</Badge>
					</CardTitle>
					<CardDescription>
						Kliknij gracza, aby dodać go do losowania drużyn.
					</CardDescription>
				</div>
			</div>

			<div class="flex flex-col gap-2 sm:flex-row sm:items-center">
				<SearchInput
					bind:value={search}
					placeholder="Szukaj gracza po nicku Discord lub LoL…"
					class="sm:flex-1"
				/>

				<div class="flex items-center gap-2 sm:w-64">
					<SearchableSelect
						options={sortFieldOptions}
						bind:value={sortField}
						searchPlaceholder="Szukaj kryterium…"
						ariaLabel="Sortuj pulę graczy po"
						onSelect={(val) => {
							if (val) sortField = val as TeamPlayerSortField;
						}}
					/>
					<Button
						size="icon"
						class="shrink-0"
						aria-label={sortDirection === 'asc' ? 'Sortuj malejąco' : 'Sortuj rosnąco'}
						title={sortDirection === 'asc' ? 'Rosnąco' : 'Malejąco'}
						onclick={() => (sortDirection = sortDirection === 'asc' ? 'desc' : 'asc')}
					>
						{#if sortDirection === 'asc'}
							<ArrowUp aria-hidden="true" />
						{:else}
							<ArrowDown aria-hidden="true" />
						{/if}
					</Button>
				</div>
			</div>
		</CardHeader>

		<CardContent>
			{#if filteredPool.length === 0}
				<p class="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
					Nie znaleziono graczy.
				</p>
			{:else}
				<div class="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
					{#each filteredPool as player (player.id)}
						<button
							type="button"
							disabled={selectedPlayers.length >= 10}
							onclick={() => addPlayer(player)}
							class="flex cursor-pointer items-center justify-between gap-2 rounded-lg border bg-background p-2.5 text-left text-sm transition-colors hover:bg-accent/50 disabled:cursor-not-allowed disabled:opacity-50"
						>
							<PlayerIdentity {player} members={authState.members} size="sm" />
							<div class="flex shrink-0 items-center gap-2">
								<div class="text-right text-[11px] leading-tight text-muted-foreground tabular-nums">
									<p class="font-medium text-foreground">{player.rating.toFixed(1)}</p>
									<p>{player.games} g.</p>
								</div>
								<UserPlus class="size-4 text-muted-foreground" aria-hidden="true" />
							</div>
						</button>
					{/each}
				</div>
			{/if}
		</CardContent>
	</Card>
</section>
