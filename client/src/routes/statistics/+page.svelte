<script lang="ts">
	import { ArrowLeft, ExternalLink, Trophy } from '@lucide/svelte';
	import { championIconUrl } from '#lib/assets.js';
	import { authState, getActiveMatches } from '#lib/auth.svelte.js';
	import { getChampionName } from '#lib/champions.svelte.js';
	import {
		average,
		averagePerMinute,
		bestGame,
		earlyGameDifference,
		kdaNumber,
		kdaText,
		percentage,
		rankPlayers,
		winRatio,
		type PlayerGame,
		type RankedPlayer,
	} from '#lib/game-data.js';
	import MatchDetailsDialog from '#lib/components/matches/MatchDetailsDialog.svelte';
	import PlayerIdentity from '#lib/components/shared/PlayerIdentity.svelte';
	import SearchInput from '#lib/components/shared/SearchInput.svelte';
	import SearchableSelect, {
		type SelectOption,
	} from '#lib/components/shared/SearchableSelect.svelte';
	import SortableHeader from '#lib/components/shared/SortableHeader.svelte';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import {
		Card,
		CardContent,
		CardDescription,
		CardHeader,
		CardTitle,
	} from '#lib/components/ui/card/index.js';
	import { nextSort, sortRows, type SortState } from '#lib/sorting.js';
	import type { MatchSummary } from '#lib/types.js';

	type RankingSortField = 'name' | 'place' | 'rating' | 'games' | 'winRate' | 'kda';
	type ChampionSortField = 'champion' | 'games' | 'winRate' | 'kda';
	type HistorySortField = 'date' | 'champion' | 'result' | 'kda' | 'cs' | 'gold' | 'dmg';

	let selectedPlayerKey = $state<string>('');
	let rankingSearch = $state('');
	let championSearch = $state('');
	let historySearch = $state('');
	let inspectedMatch = $state<MatchSummary | null>(null);

	let rankingSort = $state<SortState<RankingSortField>>({ field: 'rating', direction: 'desc' });
	let championSort = $state<SortState<ChampionSortField>>({ field: 'games', direction: 'desc' });
	let historySort = $state<SortState<HistorySortField>>({ field: 'date', direction: 'desc' });

	const ranking = $derived(rankPlayers(getActiveMatches()));

	function memberForPlayer(key: string) {
		return authState.members.find((member) => member.puuid === key) ?? null;
	}

	const playerSelectOptions = $derived<SelectOption<string>[]>(
		ranking.map((player) => {
			const member = memberForPlayer(player.key);
			return {
				value: player.key,
				label: player.name,
				description: member?.nick ? `Discord: ${member.nick}` : `${player.games.length} gier`,
				searchText: `${player.name} ${member?.nick ?? ''}`,
				badge: `#${player.place}`,
				avatarFallback: player.name.charAt(0).toUpperCase(),
			};
		}),
	);

	const sortedRanking = $derived.by(() => {
		const query = rankingSearch.trim().toLocaleLowerCase('pl-PL');
		const filtered = ranking.filter((player) => {
			if (!query) return true;
			const member = memberForPlayer(player.key);
			return `${player.name} ${member?.nick ?? ''}`.toLocaleLowerCase('pl-PL').includes(query);
		});

		return sortRows(filtered, rankingSort, (player, field) => {
			if (field === 'name') {
				const member = memberForPlayer(player.key);
				return member?.nick || player.name;
			}
			if (field === 'games') return player.games.length;
			if (field === 'winRate') return winRatio(player.games);
			if (field === 'kda') return kdaNumber(player.games);
			return player[field];
		});
	});

	const selectedPlayer = $derived<RankedPlayer | null>(
		ranking.find((player) => player.key === selectedPlayerKey) ?? null,
	);
	const selectedGames = $derived(selectedPlayer?.games ?? []);
	const selectedWins = $derived(selectedGames.filter((game) => game.player.win).length);

	const championRows = $derived.by(() => {
		const map = new Map<number, PlayerGame[]>();
		for (const game of selectedGames) {
			const list = map.get(game.player.champ) ?? [];
			list.push(game);
			map.set(game.player.champ, list);
		}
		const query = championSearch.trim().toLocaleLowerCase('pl-PL');
		const entries = [...map.entries()].filter(([championId]) => {
			if (!query) return true;
			return getChampionName(championId).toLocaleLowerCase('pl-PL').includes(query);
		});

		return sortRows(entries, championSort, ([championId, games], field) => {
			if (field === 'champion') return getChampionName(championId);
			if (field === 'games') return games.length;
			if (field === 'winRate') return winRatio(games);
			return kdaNumber(games);
		});
	});

	const playerHistoryRows = $derived.by(() => {
		const query = historySearch.trim().toLocaleLowerCase('pl-PL');
		const filtered = selectedGames.filter((game) => {
			if (!query) return true;
			const champ = getChampionName(game.player.champ);
			const result = game.player.win ? 'wygrana win' : 'przegrana loss';
			const dateStr = game.match.date ? new Date(game.match.date).toLocaleDateString('pl-PL') : '';
			return `${champ} ${result} ${dateStr} ${game.match.id}`
				.toLocaleLowerCase('pl-PL')
				.includes(query);
		});

		return sortRows(filtered, historySort, (game, field) => {
			if (field === 'date') return game.match.date ?? 0;
			if (field === 'champion') return getChampionName(game.player.champ);
			if (field === 'result') return Number(game.player.win);
			if (field === 'kda') return game.killsPerDeath;
			return game.player[field] ?? 0;
		});
	});

	function sum(games: readonly PlayerGame[], selector: (game: PlayerGame) => number): number {
		return games.reduce((total, game) => total + selector(game), 0);
	}

	function kaPerMinute(games: readonly PlayerGame[]): string {
		const minutes = sum(games, (game) => game.minutes);
		if (minutes <= 0) return '0.00';
		const ka = sum(games, (game) => (game.player.k ?? 0) + (game.player.a ?? 0));
		return (ka / minutes).toFixed(2);
	}

	function recordLabel(
		games: readonly PlayerGame[],
		selector: (game: PlayerGame) => number,
		format: (game: PlayerGame) => string,
	): string {
		const best = bestGame(games, selector);
		if (!best) return '—';
		const date = best.match.date
			? new Date(best.match.date).toLocaleDateString('pl-PL')
			: '—';
		return `${format(best)} · ${date}`;
	}
</script>

<section class="space-y-6">
	<div class="flex flex-wrap items-start justify-between gap-3">
		<div class="space-y-1">
			<h1 class="text-2xl font-semibold tracking-tight">Statystyki</h1>
			<p class="text-sm text-muted-foreground">
				Ocena 0–100: KDA 30 pkt, udział w zabójstwach 30 pkt, obrażenia/wizja 25 pkt, wygrana 15
				pkt. Przy małej liczbie gier wynik dąży do 50.
			</p>
		</div>

		{#if ranking.length > 0}
			<div class="w-full sm:w-72">
				<SearchableSelect
					bind:value={selectedPlayerKey}
					options={playerSelectOptions}
					placeholder="Przejdź do profilu gracza…"
					searchPlaceholder="Szukaj gracza…"
					allowClear
				/>
			</div>
		{/if}
	</div>

	{#if selectedPlayer}
		<div class="space-y-6">
			<div class="flex flex-wrap items-center justify-between gap-3">
				<Button size="sm" onclick={() => (selectedPlayerKey = '')}>
					<ArrowLeft aria-hidden="true" />
					Wróć do rankingu
				</Button>
			</div>

			<Card>
				<CardContent class="flex flex-wrap items-center justify-between gap-4">
					<div class="flex items-center gap-3">
						<PlayerIdentity player={selectedPlayer} members={authState.members} />
						<Badge variant="outline">
							<Trophy aria-hidden="true" />
							#{selectedPlayer.place}
						</Badge>
					</div>

					<div class="flex flex-wrap items-center gap-4 text-sm tabular-nums">
						<div>
							<p class="text-xs text-muted-foreground">Bilans</p>
							<p class="font-semibold">
								<span class="text-emerald-600 dark:text-emerald-400">{selectedWins}W</span>
								<span class="text-muted-foreground">/</span>
								<span>{selectedGames.length - selectedWins}L</span>
							</p>
						</div>
						<div>
							<p class="text-xs text-muted-foreground">Win rate</p>
							<p class="font-semibold">{percentage(winRatio(selectedGames))}</p>
						</div>
						<div>
							<p class="text-xs text-muted-foreground">KDA</p>
							<p class="font-semibold">{kdaText(selectedGames)}</p>
						</div>
						<div>
							<p class="text-xs text-muted-foreground">Punkty</p>
							<p class="font-semibold">{selectedPlayer.rating.toFixed(1)}</p>
						</div>
					</div>
				</CardContent>
			</Card>

			<div class="grid gap-4 md:grid-cols-2">
				<Card>
					<CardHeader>
						<CardTitle>Ogólne</CardTitle>
					</CardHeader>
					<CardContent>
						<dl class="divide-y text-sm">
							<div class="flex items-center justify-between py-2">
								<dt class="text-muted-foreground">CS / min</dt>
								<dd class="font-medium tabular-nums">{averagePerMinute(selectedGames, 'cs')}</dd>
							</div>
							<div class="flex items-center justify-between py-2">
								<dt class="text-muted-foreground">Złoto / min</dt>
								<dd class="font-medium tabular-nums">{averagePerMinute(selectedGames, 'gold')}</dd>
							</div>
							<div class="flex items-center justify-between py-2">
								<dt class="text-muted-foreground">Udział w złocie</dt>
								<dd class="font-medium tabular-nums">
									{percentage(average(selectedGames, (g) => g.goldShare))}
								</dd>
							</div>
							<div class="flex items-center justify-between py-2">
								<dt class="text-muted-foreground">Udział w zabójstwach</dt>
								<dd class="font-medium tabular-nums">
									{percentage(average(selectedGames, (g) => g.participation))}
								</dd>
							</div>
							<div class="flex items-center justify-between py-2">
								<dt class="text-muted-foreground">Udział w obrażeniach</dt>
								<dd class="font-medium tabular-nums">
									{percentage(average(selectedGames, (g) => g.damageShare))}
								</dd>
							</div>
						</dl>
					</CardContent>
				</Card>

				<Card>
					<CardHeader>
						<CardTitle>Early game · 15 min</CardTitle>
					</CardHeader>
					<CardContent>
						<dl class="divide-y text-sm">
							<div class="flex items-center justify-between py-2">
								<dt class="text-muted-foreground">Różnica CS</dt>
								<dd class="font-medium tabular-nums">
									{earlyGameDifference(selectedGames, 'csAt15')}
								</dd>
							</div>
							<div class="flex items-center justify-between py-2">
								<dt class="text-muted-foreground">Różnica złota</dt>
								<dd class="font-medium tabular-nums">
									{earlyGameDifference(selectedGames, 'goldAt15')}
								</dd>
							</div>
							<div class="flex items-center justify-between py-2">
								<dt class="text-muted-foreground">Różnica XP</dt>
								<dd class="font-medium tabular-nums">
									{earlyGameDifference(selectedGames, 'xpAt15')}
								</dd>
							</div>
							<div class="flex items-center justify-between py-2">
								<dt class="text-muted-foreground">Udział w first blood</dt>
								<dd class="font-medium tabular-nums">
									{percentage(average(selectedGames, (g) => g.firstBlood))}
								</dd>
							</div>
							<div class="flex items-center justify-between py-2">
								<dt class="text-muted-foreground">Śmierć przy first blood</dt>
								<dd class="font-medium tabular-nums">
									{percentage(average(selectedGames, (g) => g.firstBloodDeath))}
								</dd>
							</div>
						</dl>
					</CardContent>
				</Card>

				<Card>
					<CardHeader>
						<CardTitle>Rekordy</CardTitle>
					</CardHeader>
					<CardContent>
						<dl class="divide-y text-sm">
							<div class="flex items-center justify-between gap-2 py-2">
								<dt class="text-muted-foreground">Najlepsze KDA</dt>
								<dd class="font-medium tabular-nums">
									{recordLabel(
										selectedGames,
										(g) => g.killsPerDeath,
										(g) => `${g.player.k ?? 0}/${g.player.d ?? 0}/${g.player.a ?? 0}`,
									)}
								</dd>
							</div>
							<div class="flex items-center justify-between gap-2 py-2">
								<dt class="text-muted-foreground">Obrażenia / min</dt>
								<dd class="font-medium tabular-nums">
									{recordLabel(
										selectedGames,
										(g) => (g.minutes > 0 ? (g.player.dmg ?? 0) / g.minutes : 0),
										(g) => (g.minutes > 0 ? ((g.player.dmg ?? 0) / g.minutes).toFixed(1) : '0.0'),
									)}
								</dd>
							</div>
							<div class="flex items-center justify-between gap-2 py-2">
								<dt class="text-muted-foreground">CS / min</dt>
								<dd class="font-medium tabular-nums">
									{recordLabel(
										selectedGames,
										(g) => (g.minutes > 0 ? (g.player.cs ?? 0) / g.minutes : 0),
										(g) => (g.minutes > 0 ? ((g.player.cs ?? 0) / g.minutes).toFixed(1) : '0.0'),
									)}
								</dd>
							</div>
							<div class="flex items-center justify-between gap-2 py-2">
								<dt class="text-muted-foreground">Wizja / min</dt>
								<dd class="font-medium tabular-nums">
									{recordLabel(
										selectedGames,
										(g) => (g.minutes > 0 ? (g.player.vision ?? 0) / g.minutes : 0),
										(g) =>
											g.minutes > 0 ? ((g.player.vision ?? 0) / g.minutes).toFixed(1) : '0.0',
									)}
								</dd>
							</div>
						</dl>
					</CardContent>
				</Card>

				<Card>
					<CardHeader>
						<CardTitle>Agresja i wizja</CardTitle>
					</CardHeader>
					<CardContent>
						<dl class="divide-y text-sm">
							<div class="flex items-center justify-between py-2">
								<dt class="text-muted-foreground">Obrażenia / min</dt>
								<dd class="font-medium tabular-nums">{averagePerMinute(selectedGames, 'dmg')}</dd>
							</div>
							<div class="flex items-center justify-between py-2">
								<dt class="text-muted-foreground">K + A / min</dt>
								<dd class="font-medium tabular-nums">{kaPerMinute(selectedGames)}</dd>
							</div>
							<div class="flex items-center justify-between py-2">
								<dt class="text-muted-foreground">Solo kille / Pentakille</dt>
								<dd class="font-medium tabular-nums">
									{sum(selectedGames, (g) => g.soloKills)} /
									{sum(selectedGames, (g) => g.player.penta ?? 0)}
								</dd>
							</div>
							<div class="flex items-center justify-between py-2">
								<dt class="text-muted-foreground">Wardy / Control / Zniszczone (min)</dt>
								<dd class="font-medium tabular-nums">
									{averagePerMinute(selectedGames, 'wards')} /
									{averagePerMinute(selectedGames, 'pinks')} /
									{averagePerMinute(selectedGames, 'cleared')}
								</dd>
							</div>
						</dl>
					</CardContent>
				</Card>
			</div>

			<!-- Championi -->
			<Card>
				<CardHeader class="flex flex-row flex-wrap items-center justify-between gap-3">
					<div class="space-y-1">
						<CardTitle class="flex items-center gap-2">
							Championi
							<Badge variant="secondary">{championRows.length}</Badge>
						</CardTitle>
						<CardDescription>Wyniki gracza na poszczególnych bohaterach.</CardDescription>
					</div>
					<SearchInput
						bind:value={championSearch}
						placeholder="Szukaj bohatera…"
						class="w-full sm:w-64"
					/>
				</CardHeader>
				<CardContent>
					<div class="overflow-x-auto rounded-lg border">
						<table class="w-full border-collapse text-sm">
							<thead>
								<tr class="border-b bg-muted/30">
									<th class="px-3 py-2 text-left">
										<SortableHeader
											field="champion"
											label="Bohater"
											sortField={championSort.field}
											sortDirection={championSort.direction}
											onSort={(field) => (championSort = nextSort(championSort, field, 'asc'))}
										/>
									</th>
									<th class="px-3 py-2 text-right">
										<SortableHeader
											field="games"
											label="Gry"
											align="right"
											sortField={championSort.field}
											sortDirection={championSort.direction}
											onSort={(field) => (championSort = nextSort(championSort, field, 'desc'))}
										/>
									</th>
									<th class="px-3 py-2 text-right">
										<SortableHeader
											field="winRate"
											label="Win rate"
											align="right"
											sortField={championSort.field}
											sortDirection={championSort.direction}
											onSort={(field) => (championSort = nextSort(championSort, field, 'desc'))}
										/>
									</th>
									<th class="px-3 py-2 text-right">
										<SortableHeader
											field="kda"
											label="KDA"
											align="right"
											sortField={championSort.field}
											sortDirection={championSort.direction}
											onSort={(field) => (championSort = nextSort(championSort, field, 'desc'))}
										/>
									</th>
								</tr>
							</thead>
							<tbody class="divide-y">
								{#each championRows as [championId, games] (championId)}
									<tr class="transition-colors hover:bg-muted/20">
										<td class="px-3 py-2">
											<span class="inline-flex items-center gap-2 font-medium">
												<img
													src={championIconUrl(championId)}
													alt=""
													class="size-7 rounded-md border object-cover"
												/>
												{getChampionName(championId)}
											</span>
										</td>
										<td class="px-3 py-2 text-right tabular-nums">{games.length}</td>
										<td class="px-3 py-2 text-right tabular-nums">
											{percentage(winRatio(games))}
										</td>
										<td class="px-3 py-2 text-right tabular-nums">{kdaText(games)}</td>
									</tr>
								{:else}
									<tr>
										<td colspan="4" class="px-3 py-6 text-center text-xs text-muted-foreground">
											Nie znaleziono bohatera.
										</td>
									</tr>
								{/each}
							</tbody>
						</table>
					</div>
				</CardContent>
			</Card>

			<!-- Historia gier gracza -->
			<Card>
				<CardHeader class="flex flex-row flex-wrap items-center justify-between gap-3">
					<div class="space-y-1">
						<CardTitle class="flex items-center gap-2">
							Historia meczów gracza
							<Badge variant="secondary">{playerHistoryRows.length}</Badge>
						</CardTitle>
						<CardDescription>Kliknij „Szczegóły”, aby otworzyć pełną tabelę meczu.</CardDescription>
					</div>
					<SearchInput
						bind:value={historySearch}
						placeholder="Szukaj po bohaterze, wyniku, dacie…"
						class="w-full sm:w-72"
					/>
				</CardHeader>
				<CardContent>
					<div class="overflow-x-auto rounded-lg border">
						<table class="w-full min-w-[720px] border-collapse text-sm">
							<thead>
								<tr class="border-b bg-muted/30">
									<th class="px-3 py-2 text-left">
										<SortableHeader
											field="date"
											label="Data"
											sortField={historySort.field}
											sortDirection={historySort.direction}
											onSort={(field) => (historySort = nextSort(historySort, field, 'desc'))}
										/>
									</th>
									<th class="px-3 py-2 text-left">
										<SortableHeader
											field="champion"
											label="Bohater"
											sortField={historySort.field}
											sortDirection={historySort.direction}
											onSort={(field) => (historySort = nextSort(historySort, field, 'asc'))}
										/>
									</th>
									<th class="px-3 py-2 text-center">
										<SortableHeader
											field="result"
											label="Wynik"
											align="center"
											sortField={historySort.field}
											sortDirection={historySort.direction}
											onSort={(field) => (historySort = nextSort(historySort, field, 'desc'))}
										/>
									</th>
									<th class="px-3 py-2 text-right">
										<SortableHeader
											field="kda"
											label="K/D/A"
											align="right"
											sortField={historySort.field}
											sortDirection={historySort.direction}
											onSort={(field) => (historySort = nextSort(historySort, field, 'desc'))}
										/>
									</th>
									<th class="px-3 py-2 text-right">
										<SortableHeader
											field="cs"
											label="CS"
											align="right"
											sortField={historySort.field}
											sortDirection={historySort.direction}
											onSort={(field) => (historySort = nextSort(historySort, field, 'desc'))}
										/>
									</th>
									<th class="px-3 py-2 text-right">
										<SortableHeader
											field="gold"
											label="Złoto"
											align="right"
											sortField={historySort.field}
											sortDirection={historySort.direction}
											onSort={(field) => (historySort = nextSort(historySort, field, 'desc'))}
										/>
									</th>
									<th class="px-3 py-2 text-right">
										<SortableHeader
											field="dmg"
											label="Obrażenia"
											align="right"
											sortField={historySort.field}
											sortDirection={historySort.direction}
											onSort={(field) => (historySort = nextSort(historySort, field, 'desc'))}
										/>
									</th>
									<th class="px-3 py-2 text-right text-xs font-medium text-muted-foreground">
										Mecz
									</th>
								</tr>
							</thead>
							<tbody class="divide-y">
								{#each playerHistoryRows as game (game.match.id)}
									<tr class="transition-colors hover:bg-muted/20">
										<td class="px-3 py-2 text-xs tabular-nums">
											{game.match.date ? new Date(game.match.date).toLocaleString('pl-PL') : '—'}
										</td>
										<td class="px-3 py-2">
											<span class="inline-flex items-center gap-2 font-medium">
												<img
													src={championIconUrl(game.player.champ)}
													alt=""
													class="size-7 rounded-md border object-cover"
												/>
												{getChampionName(game.player.champ)}
											</span>
										</td>
										<td class="px-3 py-2 text-center">
											<Badge variant={game.player.win ? 'success' : 'secondary'}>
												{game.player.win ? 'Wygrana' : 'Przegrana'}
											</Badge>
										</td>
										<td class="px-3 py-2 text-right tabular-nums">
											{game.player.k ?? 0}/{game.player.d ?? 0}/{game.player.a ?? 0}
										</td>
										<td class="px-3 py-2 text-right tabular-nums">{game.player.cs ?? 0}</td>
										<td class="px-3 py-2 text-right tabular-nums">
											{(game.player.gold ?? 0).toLocaleString('pl-PL')}
										</td>
										<td class="px-3 py-2 text-right tabular-nums">
											{(game.player.dmg ?? 0).toLocaleString('pl-PL')}
										</td>
										<td class="px-3 py-2 text-right">
											<Button size="sm" onclick={() => (inspectedMatch = game.match)}>
												<ExternalLink aria-hidden="true" />
												Szczegóły
											</Button>
										</td>
									</tr>
								{:else}
									<tr>
										<td colspan="8" class="px-3 py-6 text-center text-xs text-muted-foreground">
											Brak meczów pasujących do filtra.
										</td>
									</tr>
								{/each}
							</tbody>
						</table>
					</div>
				</CardContent>
			</Card>
		</div>
	{:else}
		<Card>
			<CardHeader class="flex flex-row flex-wrap items-center justify-between gap-3">
				<div class="space-y-1">
					<CardTitle class="flex items-center gap-2">
						Ranking
						<Badge variant="secondary">{sortedRanking.length}</Badge>
					</CardTitle>
					<CardDescription>Kliknij gracza, aby zobaczyć jego szczegółowe statystyki.</CardDescription>
				</div>
				<SearchInput
					bind:value={rankingSearch}
					placeholder="Szukaj gracza po nicku LoL lub Discord…"
					class="w-full sm:w-72"
				/>
			</CardHeader>
			<CardContent>
				{#if ranking.length === 0}
					<p class="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
						Brak meczów w bazie danych.
					</p>
				{:else}
					<div class="overflow-x-auto rounded-lg border">
						<table class="w-full min-w-[600px] border-collapse text-sm">
							<thead>
								<tr class="border-b bg-muted/30">
									<th class="px-3 py-2 text-left">
										<SortableHeader
											field="name"
											label="Gracz"
											sortField={rankingSort.field}
											sortDirection={rankingSort.direction}
											onSort={(field) => (rankingSort = nextSort(rankingSort, field, 'asc'))}
										/>
									</th>
									<th class="px-3 py-2 text-right">
										<SortableHeader
											field="place"
											label="Miejsce"
											align="right"
											sortField={rankingSort.field}
											sortDirection={rankingSort.direction}
											onSort={(field) => (rankingSort = nextSort(rankingSort, field, 'asc'))}
										/>
									</th>
									<th class="px-3 py-2 text-right">
										<SortableHeader
											field="rating"
											label="Punkty"
											align="right"
											sortField={rankingSort.field}
											sortDirection={rankingSort.direction}
											onSort={(field) => (rankingSort = nextSort(rankingSort, field, 'desc'))}
										/>
									</th>
									<th class="px-3 py-2 text-right">
										<SortableHeader
											field="games"
											label="Mecze"
											align="right"
											sortField={rankingSort.field}
											sortDirection={rankingSort.direction}
											onSort={(field) => (rankingSort = nextSort(rankingSort, field, 'desc'))}
										/>
									</th>
									<th class="px-3 py-2 text-right">
										<SortableHeader
											field="winRate"
											label="Win rate"
											align="right"
											sortField={rankingSort.field}
											sortDirection={rankingSort.direction}
											onSort={(field) => (rankingSort = nextSort(rankingSort, field, 'desc'))}
										/>
									</th>
									<th class="px-3 py-2 text-right">
										<SortableHeader
											field="kda"
											label="KDA"
											align="right"
											sortField={rankingSort.field}
											sortDirection={rankingSort.direction}
											onSort={(field) => (rankingSort = nextSort(rankingSort, field, 'desc'))}
										/>
									</th>
								</tr>
							</thead>
							<tbody class="divide-y">
								{#each sortedRanking as player (player.key)}
									<tr class="transition-colors hover:bg-muted/20">
										<td class="px-3 py-2.5">
											<PlayerIdentity
												{player}
												members={authState.members}
												onSelect={(key) => (selectedPlayerKey = key)}
											/>
										</td>
										<td class="px-3 py-2.5 text-right tabular-nums">
											{#if player.place <= 3}
												<Badge variant={player.place === 1 ? 'success' : 'secondary'}>
													#{player.place}
												</Badge>
											{:else}
												#{player.place}
											{/if}
										</td>
										<td class="px-3 py-2.5 text-right font-semibold tabular-nums">
											{player.rating.toFixed(1)}
										</td>
										<td class="px-3 py-2.5 text-right tabular-nums">{player.games.length}</td>
										<td class="px-3 py-2.5 text-right tabular-nums">
											{percentage(winRatio(player.games))}
										</td>
										<td class="px-3 py-2.5 text-right tabular-nums">{kdaText(player.games)}</td>
									</tr>
								{:else}
									<tr>
										<td colspan="6" class="px-3 py-6 text-center text-xs text-muted-foreground">
											Nie znaleziono gracza.
										</td>
									</tr>
								{/each}
							</tbody>
						</table>
					</div>
				{/if}
			</CardContent>
		</Card>
	{/if}
</section>

{#if inspectedMatch}
	<MatchDetailsDialog match={inspectedMatch} onClose={() => (inspectedMatch = null)} />
{/if}
