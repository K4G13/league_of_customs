<script lang="ts">
	import {
		ArrowDown,
		ArrowUp,
		Crown,
		Layers,
		Lock,
		RotateCcw,
		Shuffle,
		UserPlus,
		X,
	} from '@lucide/svelte';
	import { authState, getActiveMatches, getEffectiveUser } from '#lib/auth.svelte.js';
	import {
		championIconUrl,
		discordAvatarUrl,
		discordDefaultAvatarUrl,
		profileIconUrl,
		ROLE_ORDER,
		type GameRole,
	} from '#lib/assets.js';
	import { requestJson } from '#lib/api.js';
	import { championState, getChampionName } from '#lib/champions.svelte.js';
	import { preferencesState } from '#lib/preferences.svelte.js';
	import {
		EMPTY_FEARLESS_STATE,
		getCurrentFearlessSession,
		getFearlessChampionIds,
		isCompletedMatch,
		type FearlessState,
	} from '#lib/fearless.js';
	import { rankPlayers } from '#lib/game-data.js';
	import { groupSessions } from '#lib/sessions.js';
	import type { MatchSummary } from '#lib/types.js';
	import MatchBrief from '#lib/components/matches/MatchBrief.svelte';
	import MatchDetailsDialog from '#lib/components/matches/MatchDetailsDialog.svelte';
	import PlayerIdentity from '#lib/components/shared/PlayerIdentity.svelte';
	import RoleRadarChart from '#lib/components/shared/RoleRadarChart.svelte';
	import SearchInput from '#lib/components/shared/SearchInput.svelte';
	import SearchableSelect, {
		type SelectOption,
	} from '#lib/components/shared/SearchableSelect.svelte';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as HoverCard from '#lib/components/ui/hover-card/index.js';
	import * as Popover from '#lib/components/ui/popover/index.js';
	import * as Tabs from '#lib/components/ui/tabs/index.js';
	import {
		Card,
		CardContent,
		CardDescription,
		CardHeader,
		CardTitle,
	} from '#lib/components/ui/card/index.js';
	import { sortRows, type SortDirection } from '#lib/sorting.js';

	let { view }: { view: 'create' | 'series' } = $props();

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

	interface FearlessResponse {
		sessionKey: string | null;
		seriesKeys?: string[];
		state: FearlessState;
	}

	function canonicalSessionsKey(keys: readonly string[]): string {
		const uniqueSorted = [...new Set(keys)].sort();
		return uniqueSorted.length === 1
			? `session:${uniqueSorted[0]}`
			: `sessions:${uniqueSorted.join('|')}`;
	}

	function resolveSeriesSlice(fromKey: string, toKey: string) {
		if (!fromKey || !toKey) return [];
		const fromIndex = allSessions.findIndex((session) => session.key === fromKey);
		const toIndex = allSessions.findIndex((session) => session.key === toKey);
		if (fromIndex === -1 || toIndex === -1) return [];
		const startIdx = Math.min(fromIndex, toIndex);
		const endIdx = Math.max(fromIndex, toIndex);
		return allSessions.slice(startIdx, endIdx + 1);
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
	let fearlessState = $state<FearlessState>({
		clearedAt: EMPTY_FEARLESS_STATE.clearedAt,
		added: [],
		removed: [],
	});
	let fearlessStateSessionKey = $state('');
	let fearlessLoading = $state(false);
	let fearlessSaving = $state(false);
	let fearlessError = $state('');
	let fearlessStatus = $state('');
	let fearlessChampionToAdd = $state('');
	let fearlessSearch = $state('');
	let fearlessFromKey = $state('');
	let fearlessToKey = $state('');
	let draftFromKey = $state('');
	let draftToKey = $state('');
	let seriesRangePopoverOpen = $state(false);
	let fearlessRangeSourceKey = $state('');
	let fearlessRangeCustomized = $state(false);
	let draggingId = $state<string | null>(null);
	let dropZoneHover = $state<0 | 1 | 2 | null>(null);
	let createTab = $state<'players' | 'teams'>('players');
	let selectedMatch = $state<MatchSummary | null>(null);
	let seriesPopoverOpen = $state(false);

	const isAdmin = $derived(getEffectiveUser().admin === true);
	const rankingByPuuid = $derived(
		new Map(rankPlayers(getActiveMatches()).map((player) => [player.key, player])),
	);
	const allSessions = $derived(groupSessions(getActiveMatches()));
	let selectedSeriesKey = $state('');
	const currentMatchSession = $derived(
		getCurrentFearlessSession(getActiveMatches(), authState.currentSeriesId),
	);
	const currentSessionKey = $derived(currentMatchSession?.key ?? '');
	const activeSeries = $derived(
		allSessions.find((session) => session.key === selectedSeriesKey) ??
			currentMatchSession ??
			allSessions[0] ??
			null,
	);
	function playerAvatarSources(key: string, name: string, avatar?: number | null): string[] {
		const member = authState.members.find(
			(m) => m.puuid === key || m.id === key || m.nick === name,
		);
		const iconId = avatar ?? rankingByPuuid.get(key)?.avatar;
		const icon = profileIconUrl(championState.version, iconId);
		const discord = member?.id && member.discordAvatar
			? discordAvatarUrl(member.id, member.discordAvatar)
			: member?.avatarUrl && !member.avatarUrl.includes('/embed/avatars/')
				? member.avatarUrl
				: discordDefaultAvatarUrl(member?.id);

		if (preferencesState.playerDisplayMode === 'league') return icon ? [icon] : [];
		if (preferencesState.playerDisplayMode === 'discord') return [discord];
		return member?.id ? [discord] : icon ? [icon] : [];
	}

	const seriesOptions = $derived(
		allSessions.map((session) => {
			const matchCount = session.squads.reduce((sum, squad) => sum + squad.matches.length, 0);
			const prefix = session.key === currentSessionKey ? 'Aktualna seria · ' : '';
			const firstMatch = session.squads[0]?.matches[0];
			const blue = (firstMatch?.players ?? [])
				.filter((p) => p.team === 100)
				.slice(0, 5)
				.map((p) => ({
					name: p.name,
					src: playerAvatarSources(p.key || p.name, p.name, p.avatar),
				}));
			const red = (firstMatch?.players ?? [])
				.filter((p) => p.team === 200)
				.slice(0, 5)
				.map((p) => ({
					name: p.name,
					src: playerAvatarSources(p.key || p.name, p.name, p.avatar),
				}));
			return {
				value: session.key,
				label: `${prefix}${session.name || formatMatchDate(session.date)} (${matchCount} g.)`,
				blue,
				red,
			};
		}),
	);
	const activeSeriesOption = $derived(
		seriesOptions.find((opt) => opt.value === activeSeries?.key) ?? seriesOptions[0] ?? null,
	);
	const currentSessionMatches = $derived(
		activeSeries?.squads.flatMap((squad) => squad.matches) ?? [],
	);
	const currentSeriesPlayerCount = $derived(
		new Set(currentSessionMatches.flatMap((match) => (match.players ?? []).map((player) => player.key || player.name))).size,
	);
	const currentSeriesChampionCount = $derived(
		new Set(currentSessionMatches.flatMap((match) => (match.players ?? []).map((player) => player.champ).filter((championId) => championId > 0))).size,
	);
	const currentSeriesHistory = $derived(
		[...currentSessionMatches]
			.sort((a, b) => (b.date ?? 0) - (a.date ?? 0))
			.map((match) => ({
				match,
				squadName:
					activeSeries?.squads.find((squad) =>
						squad.matches.some((squadMatch) => squadMatch.id === match.id),
					)?.name ?? null,
			})),
	);
	function openSeriesRangePopover() {
		draftFromKey = fearlessFromKey || activeSeries?.key || '';
		draftToKey = fearlessToKey || activeSeries?.key || '';
		seriesRangePopoverOpen = true;
	}

	function applySeriesRange() {
		if (!draftFromKey || !draftToKey) return;
		fearlessFromKey = draftFromKey;
		fearlessToKey = draftToKey;
		fearlessRangeCustomized =
			draftFromKey !== (activeSeries?.key ?? '') || draftToKey !== (activeSeries?.key ?? '');
		fearlessStatus = '';
		seriesRangePopoverOpen = false;
	}

	const seriesTeams = $derived.by(() => {
		if (currentSessionMatches.length === 0) return [];
		const sorted = [...currentSessionMatches].sort((a, b) => (b.date ?? 0) - (a.date ?? 0));
		const latestMatch = sorted[0];
		const latestTeamById = new Map<string, 100 | 200>();
		for (const p of latestMatch?.players ?? []) {
			const id = p.key || p.name;
			if (id && (p.team === 100 || p.team === 200)) {
				latestTeamById.set(id, p.team);
			}
		}

		const buildTeam = (teamId: 100 | 200, name: string, accent: string) => {
			const map = new Map<
				string,
				{
					id: string;
					key: string;
					name: string;
					avatar: number | null;
					games: number;
					wins: number;
					k: number;
					d: number;
					a: number;
				}
			>();
			for (const match of currentSessionMatches) {
				for (const p of match.players ?? []) {
					const id = p.key || p.name;
					if (!id || latestTeamById.get(id) !== teamId) continue;
					const prev = map.get(id) ?? {
						id,
						key: id,
						name: p.name || id,
						avatar: rankingByPuuid.get(id)?.avatar ?? null,
						games: 0,
						wins: 0,
						k: 0,
						d: 0,
						a: 0,
					};
					prev.games += 1;
					if (p.win) prev.wins += 1;
					prev.k += p.k ?? 0;
					prev.d += p.d ?? 0;
					prev.a += p.a ?? 0;
					map.set(id, prev);
				}
			}
			return {
				name,
				accent,
				players: [...map.values()].sort((a, b) => b.wins - a.wins || b.games - a.games),
			};
		};
		return [
			buildTeam(100, 'Team Blue', 'border-sky-500/40'),
			buildTeam(200, 'Team Red', 'border-rose-500/40'),
		];
	});
	const validDraft = $derived(
		selectedPlayers.length === 10 &&
			draftPlayers.length === 10 &&
			selectedPlayers.every((player) => draftPlayers.some((entry) => entry.id === player.id)) &&
			draftPlayers.filter((entry) => entry.zone === 1).length === 5 &&
			draftPlayers.filter((entry) => entry.zone === 2).length === 5,
	);
	const selectedFearlessRange = $derived.by(() => {
		const slice = resolveSeriesSlice(fearlessFromKey, fearlessToKey);
		if (slice.length === 0) return null;
		const seriesKeys = slice.map((session) => session.key).sort();
		return {
			seriesKeys,
			seriesCount: slice.length,
			key: canonicalSessionsKey(seriesKeys),
		};
	});
	const draftSeriesPreview = $derived.by(() => {
		const slice = resolveSeriesSlice(draftFromKey, draftToKey);
		const matchIds = new Set<string>();
		for (const session of slice) {
			for (const squad of session.squads) {
				for (const match of squad.matches) {
					if (isCompletedMatch(match)) matchIds.add(match.id);
				}
			}
		}
		return {
			seriesCount: slice.length,
			matchCount: matchIds.size,
		};
	});
	const selectedFearlessMatches = $derived.by(() => {
		if (!selectedFearlessRange) return [];
		const keySet = new Set(selectedFearlessRange.seriesKeys);
		const matchMap = new Map<string, MatchSummary>();
		for (const session of allSessions) {
			if (!keySet.has(session.key)) continue;
			for (const squad of session.squads) {
				for (const match of squad.matches) {
					if (isCompletedMatch(match)) matchMap.set(match.id, match);
				}
			}
		}
		return [...matchMap.values()];
	});
	const isCurrentFearlessSeriesSelected = $derived.by(() => {
		if (!currentMatchSession || !selectedFearlessRange) return false;
		return (
			selectedFearlessRange.seriesKeys.length === 1 &&
			selectedFearlessRange.seriesKeys[0] === currentMatchSession.key
		);
	});
	const currentFearlessState = $derived(
		fearlessStateSessionKey === selectedFearlessRange?.key
			? fearlessState
			: EMPTY_FEARLESS_STATE,
	);
	const fearlessChampionIds = $derived(
		getFearlessChampionIds(selectedFearlessMatches, currentFearlessState),
	);
	const fearlessChampionSet = $derived(new Set(fearlessChampionIds));
	const fearlessRows = $derived(
		fearlessChampionIds
			.map((championId) => ({ championId, name: getChampionName(championId) }))
			.sort((a, b) => a.name.localeCompare(b.name, 'pl-PL')),
	);
	function normalizeChampionSearch(value: string): string {
		return value
			.trim()
			.toLocaleLowerCase('pl-PL')
			.replace(/['’`\s.-]+/g, '');
	}

	function levenshtein(a: string, b: string): number {
		const m = a.length;
		const n = b.length;
		const dp = Array.from({ length: n + 1 }, (_, i) => i);
		for (let i = 1; i <= m; i += 1) {
			let prev = dp[0];
			dp[0] = i;
			for (let j = 1; j <= n; j += 1) {
				const temp = dp[j];
				dp[j] =
					a[i - 1] === b[j - 1]
						? prev
						: 1 + Math.min(prev, dp[j], dp[j - 1]);
				prev = temp;
			}
		}
		return dp[n];
	}

	function matchesFearlessQuery(name: string, rawQuery: string): boolean {
		const q = normalizeChampionSearch(rawQuery);
		if (!q) return true;
		const target = normalizeChampionSearch(name);
		if (target.includes(q)) return true;
		if (q.length < 3) return false;

		const maxEdits = q.length >= 6 ? 2 : 1;
		if (levenshtein(q, target) <= maxEdits) return true;

		for (let len = Math.max(2, q.length - 1); len <= Math.min(target.length, q.length + 1); len += 1) {
			for (let start = 0; start <= target.length - len; start += 1) {
				if (levenshtein(q, target.slice(start, start + len)) <= maxEdits) {
					return true;
				}
			}
		}
		return false;
	}

	const fearlessQuery = $derived(normalizeChampionSearch(fearlessSearch));
	const matchingFearlessCount = $derived(
		fearlessQuery
			? fearlessRows.filter((entry) => matchesFearlessQuery(entry.name, fearlessSearch)).length
			: fearlessRows.length,
	);
	const fearlessChampionOptions = $derived<SelectOption<string>[]>(
		Object.entries(championState.byId)
			.filter(([id]) => !fearlessChampionSet.has(Number(id)))
			.sort(([, a], [, b]) => a.name.localeCompare(b.name, 'pl-PL'))
			.map(([id, champion]) => ({
				value: id,
				label: champion.name,
				avatarUrl: championIconUrl(Number(id)),
			})),
	);

	function resetFearlessRangeToCurrentSeries() {
		const targetKey = activeSeries?.key || currentMatchSession?.key || '';
		if (!targetKey) return;

		fearlessRangeCustomized = false;
		fearlessStatus = '';
		fearlessFromKey = targetKey;
		fearlessToKey = targetKey;
	}

	$effect(() => {
		if (view !== 'series') return;
		const sourceKey = activeSeries?.key ?? '';
		if (sourceKey === fearlessRangeSourceKey) return;

		fearlessRangeSourceKey = sourceKey;
		fearlessRangeCustomized = false;
		fearlessStatus = '';
		fearlessFromKey = sourceKey;
		fearlessToKey = sourceKey;
	});

	$effect(() => {
		if (view !== 'series') return;
		const range = selectedFearlessRange;
		if (!range) {
			fearlessStateSessionKey = '';
			fearlessLoading = false;
			fearlessError = '';
			return;
		}

		let current = true;
		fearlessLoading = true;
		fearlessError = '';
		const params = new URLSearchParams({ seriesKeys: range.seriesKeys.join(',') });
		void requestJson<FearlessResponse>(`/api/fearless?${params}`)
			.then((response) => {
				if (!current) return;
				if (response.sessionKey !== range.key) {
					fearlessStateSessionKey = '';
					fearlessError = 'Zakres serii się zmienił. Odśwież stronę.';
					return;
				}
				fearlessState = response.state;
				fearlessStateSessionKey = range.key;
			})
			.catch((error) => {
				if (current) {
					fearlessError =
						error instanceof Error ? error.message : 'Nie udało się pobrać stanu Fearless.';
				}
			})
			.finally(() => {
				if (current) fearlessLoading = false;
			});

		return () => {
			current = false;
		};
	});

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

	function roleDistribution(players: readonly DraftCandidate[]): Partial<Record<GameRole, number>> {
		const distribution: Partial<Record<GameRole, number>> = {};
		for (const player of players) {
			const playedRoles = new Set<GameRole>();
			for (const game of rankingByPuuid.get(player.key)?.games ?? []) {
				const value = game.player.role?.trim().toUpperCase().replace(/[\s-]+/g, '_');
				const role = ROLE_ORDER.find(
					(knownRole) =>
						knownRole === value ||
						(knownRole === 'MID' && ['MIDDLE', 'MIDDLE_LANE', 'MID_LANE'].includes(value ?? '')) ||
						(knownRole === 'BOT' && ['BOTTOM', 'BOTTOM_LANE', 'BOT_LANE'].includes(value ?? '')) ||
						(knownRole === 'SUPPORT' && ['UTILITY', 'UTILITY_LANE'].includes(value ?? '')),
				);
				if (role) playedRoles.add(role);
			}

			if (playedRoles.size === 0) continue;
			const roleWeight = 1 / playedRoles.size;
			for (const role of playedRoles) {
				distribution[role] = (distribution[role] ?? 0) + roleWeight;
			}
		}
		return distribution;
	}

	async function updateFearless(action: 'reset' | 'add' | 'remove', championId?: number) {
		const range = selectedFearlessRange;
		if (!isAdmin || !range) return;
		if (action === 'remove' && !isCurrentFearlessSeriesSelected) return;
		if (
			action === 'reset' &&
			!window.confirm('Zresetować bany Fearless w wybranym zakresie meczów?')
		) {
			return;
		}

		fearlessSaving = true;
		fearlessError = '';
		fearlessStatus = '';
		try {
			const response = await requestJson<FearlessResponse>('/api/fearless', {
				sessionKey: range.key,
				seriesKeys: range.seriesKeys,
				action,
				championId,
			});
			if (response.sessionKey !== range.key) {
				throw new Error('Zakres serii się zmienił. Odśwież stronę.');
			}
			fearlessState = response.state;
			fearlessStateSessionKey = range.key;
			fearlessChampionToAdd = '';
			fearlessStatus =
				action === 'reset'
					? 'Zresetowano bany Fearless w wybranym zakresie.'
					: action === 'add'
						? 'Dodano championa do blokady.'
						: 'Usunięto championa z blokady.';
		} catch (error) {
			fearlessError =
				error instanceof Error ? error.message : 'Nie udało się zaktualizować stanu Fearless.';
		} finally {
			fearlessSaving = false;
		}
	}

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
		draftPlayers = [...draftPlayers, { ...player, zone: 0, captain: false }];
	}

	function removePlayer(id: string) {
		selectedPlayers = selectedPlayers.filter((player) => player.id !== id);
		draftPlayers = draftPlayers.filter((entry) => entry.id !== id);
	}

	function clearSelection() {
		selectedPlayers = [];
		draftPlayers = [];
		statusMessage = '';
	}

	function resetTeams() {
		draftPlayers = selectedPlayers.map((player) => ({
			...player,
			zone: 0,
			captain: false,
		}));
		statusMessage = 'Wyczyszczono przydział. Pierwszy gracz dodany do drużyny zostanie kapitanem.';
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
		statusMessage = 'Wylosowano kapitanów. Przeciągnij graczy lub kliknij, aby przypisać do drużyny.';
	}

	function matchResult(match: (typeof currentSessionMatches)[number]): string {
		const winner = match.players?.find((player) => player.win);
		return winner ? `Wygrana · drużyna ${winner.team === 100 ? 'niebieska' : 'czerwona'}` : 'Brak wyniku';
	}

	function matchScore(match: (typeof currentSessionMatches)[number]): string {
		const blueKills = (match.players ?? [])
			.filter((player) => player.team === 100)
			.reduce((total, player) => total + (player.k ?? 0), 0);
		const redKills = (match.players ?? [])
			.filter((player) => player.team === 200)
			.reduce((total, player) => total + (player.k ?? 0), 0);
		return `${blueKills} – ${redKills}`;
	}

	function matchTeamRoster(match: (typeof currentSessionMatches)[number], team: 100 | 200): string {
		return (match.players ?? [])
			.filter((player) => player.team === team)
			.map((player) => player.name)
			.join(', ') || 'Brak danych';
	}

	function formatMatchDate(timestamp?: number): string {
		if (!timestamp) return 'Nieznana data';
		return new Intl.DateTimeFormat('pl-PL', {
			day: 'numeric',
			month: 'short',
			hour: '2-digit',
			minute: '2-digit',
		}).format(timestamp);
	}

	function movePlayer(playerId: string, destination: 0 | 1 | 2) {
		const target = draftPlayers.find((entry) => entry.id === playerId);
		if (!target || target.zone === destination) return;

		if (destination !== 0) {
			const count = draftPlayers.filter((entry) => entry.zone === destination).length;
			if (count >= 5) return;
		}

		const hasCaptainInDest =
			destination !== 0 && draftPlayers.some((entry) => entry.zone === destination && entry.captain);

		draftPlayers = draftPlayers.map((entry) =>
			entry.id === playerId
				? {
						...entry,
						zone: destination,
						captain: destination === 0 ? false : !hasCaptainInDest,
					}
				: entry,
		);
	}

	function movePlayerByClick(player: DraftEntry) {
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
			{ id: 1 as const, title: 'Team Blue', accent: 'border-sky-500/40' },
			{ id: 2 as const, title: 'Team Red', accent: 'border-rose-500/40' },
		].map((zone) => ({
			...zone,
			list: playersInZone(zone.id),
			average: zone.id === 1 || zone.id === 2 ? teamAverage(zone.id) : null,
			roleCounts: roleDistribution(playersInZone(zone.id)),
		})),
	);
</script>

<section class="space-y-6">
	<div class="flex flex-wrap items-center justify-between gap-3">
		<div class="space-y-1">
			{#if view === 'create'}
				<h1 class="text-4xl font-semibold tracking-tight poppins">Tworzenie drużyn</h1>
			{:else}
				<h1 class="text-4xl font-semibold tracking-tight poppins">Aktualna seria</h1>
			{/if}
		</div>
		{#if view === 'series' && seriesOptions.length > 0}
			<Popover.Root bind:open={seriesPopoverOpen}>
				<Popover.Trigger>
					{#snippet child({ props })}
						<Button
							{...props}
							variant="outline"
							class="h-auto w-full justify-between gap-3 px-3 py-2 sm:w-[540px]"
							aria-label="Wybierz serię"
						>
							{#if activeSeriesOption}
								<div class="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-2">
									<span class="truncate text-sm font-medium">{activeSeriesOption.label}</span>
									{#if activeSeriesOption.blue.length > 0 || activeSeriesOption.red.length > 0}
										<div class="flex shrink-0 items-center gap-1.5">
											<div class="flex -space-x-1.5">
												{#each activeSeriesOption.blue as p (p.name)}
													{#each p.src as src (src)}
														<img src={src} alt={p.name} title={p.name} class="size-7 rounded-full border border-sky-500/60 object-cover" />
													{/each}
												{/each}
											</div>
											<span class="text-[10px] font-semibold uppercase text-muted-foreground">vs</span>
											<div class="flex -space-x-1.5">
												{#each activeSeriesOption.red as p (p.name)}
													{#each p.src as src (src)}
														<img src={src} alt={p.name} title={p.name} class="size-7 rounded-full border border-rose-500/60 object-cover" />
													{/each}
												{/each}
											</div>
										</div>
									{/if}
								</div>
							{:else}
								<span>Wybierz serię…</span>
							{/if}
						</Button>
					{/snippet}
				</Popover.Trigger>
				<Popover.Content class="w-[min(92vw,540px)] p-1.5" align="end">
					<div class="max-h-72 space-y-1 overflow-y-auto">
						{#each seriesOptions as option (option.value)}
							<button
								type="button"
								onclick={() => {
									selectedSeriesKey = option.value;
									fearlessRangeCustomized = false;
									seriesPopoverOpen = false;
								}}
								class={`flex w-full items-center justify-between gap-2 rounded-md px-2.5 py-2 text-left text-sm transition-colors hover:bg-accent ${
									option.value === activeSeriesOption?.value ? 'bg-accent/60 font-medium' : ''
								}`}
							>
								<span class="truncate">{option.label}</span>
								{#if option.blue.length > 0 || option.red.length > 0}
									<div class="flex shrink-0 items-center gap-1.5">
										<div class="flex -space-x-1.5">
											{#each option.blue as p (p.name)}
												{#each p.src as src (src)}
													<img src={src} alt={p.name} title={p.name} class="size-7 rounded-full border border-sky-500/60 object-cover" />
												{/each}
											{/each}
										</div>
										<span class="text-[10px] font-semibold uppercase text-muted-foreground">vs</span>
										<div class="flex -space-x-1.5">
											{#each option.red as p (p.name)}
												{#each p.src as src (src)}
													<img src={src} alt={p.name} title={p.name} class="size-7 rounded-full border border-rose-500/60 object-cover" />
												{/each}
											{/each}
										</div>
									</div>
								{/if}
							</button>
						{/each}
					</div>
				</Popover.Content>
			</Popover.Root>
		{/if}
	</div>

	{#if authState.memberError}
		<p role="alert" class="text-sm text-destructive">{authState.memberError}</p>
	{/if}

	{#if view === 'create'}
	<Tabs.Root bind:value={createTab} class="flex-col items-stretch space-y-6">
		<Tabs.List class="grid h-auto w-full max-w-lg grid-cols-2 gap-1 rounded-xl border bg-muted/50 p-1">
			<Tabs.Trigger
				value="players"
				class="min-h-10 rounded-lg px-3 py-2 text-xs data-active:border-primary data-active:bg-primary data-active:text-primary-foreground data-active:shadow-sm sm:text-sm"
			>
				Wybór graczy
			</Tabs.Trigger>
			<Tabs.Trigger
				value="teams"
				disabled={selectedPlayers.length !== 10}
				class="min-h-10 rounded-lg px-3 py-2 text-xs data-active:border-primary data-active:bg-primary data-active:text-primary-foreground data-active:shadow-sm sm:text-sm"
			>			
				{#if selectedPlayers.length !== 10}	 <Lock/> {/if}
				Przydział drużyn 
			</Tabs.Trigger>
		</Tabs.List>
	</Tabs.Root>
	{/if}

	{#if view === 'create' && createTab === 'players'}
	<section class="space-y-6">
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
			<div class="flex flex-wrap items-center gap-2">
				{#if selectedPlayers.length > 0}
					<Button size="sm" variant="outline" onclick={clearSelection}>
						<RotateCcw aria-hidden="true" />
						Wyczyść wybór
					</Button>
				{/if}
				{#if selectedPlayers.length === 10}
					<Button
						size="sm"
						class="team-builder-next-ready"
						onclick={() => (createTab = 'teams')}
					>
						Przejdź dalej
					</Button>
				{/if}
			</div>
		</CardHeader>
		<CardContent class="min-h-[116px]">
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

		<CardContent class="min-h-[116px]">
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
	{/if}

	{#if view === 'series'}
		<section class="space-y-8">
			<!-- Bany Fearless -->
			<section class="space-y-4">
				<div class="flex flex-wrap items-center justify-between gap-3">
					<div class="flex items-center gap-2.5">
						<h2 class="text-lg font-semibold">Bany Fearless</h2>
						<Badge variant="secondary">{fearlessChampionIds.length}</Badge>
						<span class="text-xs text-muted-foreground">
							z {selectedFearlessMatches.length} meczów
						</span>
					</div>

					<div class="flex flex-wrap items-center gap-2">
						<Popover.Root bind:open={seriesRangePopoverOpen}>
							<Popover.Trigger>
								{#snippet child({ props })}
									<Button
										{...props}
										size="sm"
										variant={selectedFearlessRange && selectedFearlessRange.seriesCount > 1 ? 'secondary' : 'outline'}
										disabled={seriesOptions.length === 0}
										onclick={openSeriesRangePopover}
										aria-label="Wybierz zakres serii"
									>
										<Layers aria-hidden="true" />
										{#if selectedFearlessRange && selectedFearlessRange.seriesCount > 1}
											Zakres serii ({selectedFearlessRange.seriesCount})
										{:else}
											Zakres serii
										{/if}
									</Button>
								{/snippet}
							</Popover.Trigger>

							<Popover.Content class="w-80 space-y-3" align="end">
								<p class="text-sm font-medium">Zakres serii Fearless</p>

								<div class="space-y-2.5">
									<label class="block space-y-1">
										<span class="text-xs font-medium text-muted-foreground">Od serii</span>
										<select
											bind:value={draftFromKey}
											class="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
										>
											{#each seriesOptions as option (option.value)}
												<option value={option.value}>{option.label}</option>
											{/each}
										</select>
									</label>

									<label class="block space-y-1">
										<span class="text-xs font-medium text-muted-foreground">Do serii</span>
										<select
											bind:value={draftToKey}
											class="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
										>
											{#each seriesOptions as option (option.value)}
												<option value={option.value}>{option.label}</option>
											{/each}
										</select>
									</label>
								</div>

								{#if draftSeriesPreview.seriesCount > 0}
									<p class="text-xs text-muted-foreground">
										Wybrano: {draftSeriesPreview.seriesCount}
										{draftSeriesPreview.seriesCount === 1 ? 'seria' : draftSeriesPreview.seriesCount < 5 ? 'serie' : 'serii'}
										· {draftSeriesPreview.matchCount} meczów
									</p>
								{/if}

								<div class="flex justify-end gap-2 pt-1">
									<Button
										size="sm"
										variant="ghost"
										onclick={() => (seriesRangePopoverOpen = false)}
									>
										Anuluj
									</Button>

									<Button
										size="sm"
										disabled={draftSeriesPreview.seriesCount === 0}
										onclick={applySeriesRange}
									>
										Zastosuj
									</Button>
								</div>
							</Popover.Content>
						</Popover.Root>

						<Button
							size="sm"
							variant="ghost"
							disabled={!activeSeries && !currentMatchSession}
							onclick={resetFearlessRangeToCurrentSeries}
						>
							Aktualna seria
						</Button>
					</div>
				</div>

				{#if fearlessError}
					<p role="alert" class="text-sm text-destructive">{fearlessError}</p>
				{/if}

				{#if fearlessStatus}
					<p role="status" class="text-sm text-muted-foreground">{fearlessStatus}</p>
				{/if}

				{#if !selectedFearlessRange}
					<p class="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
						Wybierz zakres serii, aby wyświetlić bany Fearless.
					</p>
				{:else if fearlessLoading}
					<div
						role="status"
						aria-label="Ładowanie banów Fearless"
						class="space-y-4"
					>
						<div class="flex flex-col gap-2 sm:flex-row sm:items-center">
							<div class="h-9 w-full animate-pulse rounded-md bg-muted sm:max-w-sm"></div>
							<div class="h-9 w-full animate-pulse rounded-md bg-muted sm:max-w-xs"></div>
						</div>

						<div class="grid grid-cols-6 gap-2.5 sm:grid-cols-8 md:grid-cols-10 lg:grid-cols-12">
							{#each Array.from({ length: 24 }) as _, i (i)}
								<div class="aspect-square animate-pulse rounded-lg border bg-muted/50"></div>
							{/each}
						</div>
					</div>
				{:else}
					<div class="flex flex-col gap-2 sm:flex-row sm:items-center">
						<SearchInput
							bind:value={fearlessSearch}
							placeholder="Sprawdź, czy postać jest w banie Fearless…"
							class="sm:max-w-sm"
						/>

						{#if fearlessChampionOptions.length > 0 && isAdmin}
							<SearchableSelect
								options={fearlessChampionOptions}
								bind:value={fearlessChampionToAdd}
								placeholder="Dodaj zablokowaną postać…"
								ariaLabel="Dodaj postać do blokady Fearless"
								disabled={fearlessSaving}
								onSelect={(value) => {
									if (value) void updateFearless('add', Number(value));
								}}
								class="sm:max-w-xs"
							/>
						{/if}
					</div>

					{#if fearlessRows.length > 0}
						<div class="grid grid-cols-6 gap-2.5 sm:grid-cols-8 md:grid-cols-10 lg:grid-cols-12">
							{#each fearlessRows as entry (entry.championId)}
								{@const isMatch = matchesFearlessQuery(entry.name, fearlessSearch)}
								{@const isSingleMatch = Boolean(fearlessQuery) && isMatch && matchingFearlessCount === 1}

								<HoverCard.Root openDelay={200} closeDelay={100}>
									<HoverCard.Trigger
										class={`group relative aspect-square overflow-hidden rounded-lg border bg-muted/20 transition-all hover:scale-105 focus-visible:ring-2 focus-visible:ring-ring ${
											isSingleMatch
												? 'fearless-single-match border-white ring-2 ring-white/80'
												: isMatch
													? 'hover:border-amber-500/60'
													: 'opacity-30 grayscale'
										}`}
										aria-label={entry.name}
										tabindex={0}
									>
										<img
											src={championIconUrl(entry.championId)}
											alt=""
											class="size-full object-cover"
										/>
									</HoverCard.Trigger>

									<HoverCard.Content class="space-y-2">
										<p class="font-medium">{entry.name}</p>

										{#if isAdmin && isCurrentFearlessSeriesSelected}
											<Button
												size="sm"
												variant="destructive"
												class="w-full"
												disabled={fearlessSaving}
												onclick={() => void updateFearless('remove', entry.championId)}
											>
												Usuń z banów
											</Button>
										{/if}
									</HoverCard.Content>
								</HoverCard.Root>
							{/each}
						</div>
					{:else}
						<p class="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
							W wybranym zakresie nie ma jeszcze zablokowanych postaci.
						</p>
					{/if}
				{/if}
			</section>


		<!-- Historia gier -->
		{#if currentSeriesHistory.length > 0}
			<div class="max-h-[460px] space-y-2.5 overflow-y-auto pr-1">
				{#each currentSeriesHistory as entry (entry.match.id)}
					<MatchBrief
						match={entry.match}
						onSelect={(clicked) => (selectedMatch = clicked)}
					/>
				{/each}
			</div>
		{:else}
			<p class="p-6 text-center text-sm text-muted-foreground">
				W tej serii nie ma jeszcze gier.
			</p>
		{/if}



		<!-- Dwie drużyny -->
		{#if seriesTeams.length > 0}
			<div class="grid gap-4 md:grid-cols-2">
				{#each seriesTeams as team (team.name)}
					<Card>
						<CardContent class="p-0">
							<ul class="divide-y divide-border/50">
								{#each team.players as player (player.id)}
									<li class="flex items-center justify-between gap-3 px-4 py-3">
										<PlayerIdentity {player} members={authState.members} />

										<div class="flex shrink-0 items-center gap-3">
											<!-- KDA -->
											<div
												class="flex items-center gap-1 rounded-md border border-border/50 bg-background/40 px-2 py-1 text-xs font-semibold tabular-nums"
												aria-label={`KDA: ${player.k}/${player.d}/${player.a}`}
											>
												<span>{player.k}</span>
												<span class="text-muted-foreground/50">/</span>
												<span>{player.d}</span>
												<span class="text-muted-foreground/50">/</span>
												<span>{player.a}</span>
											</div>

											<!-- Win / Loss -->
											<div class="flex min-w-[76px] items-center justify-center gap-1.5 rounded-md border border-border/50 bg-background/40 px-2 py-1 text-xs font-semibold tabular-nums">
												<span class="text-emerald-500">{player.wins}W</span>
												<span class="text-muted-foreground/40">·</span>
												<span class="text-rose-400">{player.games - player.wins}L</span>
											</div>
										</div>
									</li>
								{/each}
							</ul>
						</CardContent>
					</Card>
				{/each}
			</div>
		{/if}

		</section>
	{/if}

	{#if view === 'create' && createTab === 'teams'}
	<section class="space-y-4">
		<div class="flex flex-wrap items-center justify-between gap-3">
			<div>
				<h2 class="text-lg font-semibold">Przydział drużyn</h2>
				<p class="text-sm text-muted-foreground">
					Przeciągnij graczy lub kliknij, aby przypisać do drużyny. Pierwszy dodany gracz zostaje kapitanem — możesz też wylosować kapitanów.
				</p>
			</div>
			<div class="flex flex-wrap items-center gap-2">
				<Button
					variant="outline"
					size="sm"
					disabled={!draftPlayers.some((entry) => entry.zone !== 0)}
					onclick={resetTeams}
				>
					<RotateCcw aria-hidden="true" />
					Wyczyść drużyny
				</Button>
				<Button size="sm" disabled={selectedPlayers.length !== 10} onclick={startDraft}>
					<Shuffle aria-hidden="true" />
					Losuj kapitanów
				</Button>
			</div>
		</div>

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
					class={`flex min-h-[660px] flex-col gap-3 rounded-xl border bg-card p-4 shadow-xs transition-colors ${zone.accent} ${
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

					{#if zone.id > 0}
						<RoleRadarChart
							counts={zone.roleCounts}
							ariaLabel={`Rozkład ról w strefie ${zone.title}`}
							compact
						/>
					{/if}

					<div class="min-h-0 flex-1 space-y-2 overflow-y-auto pr-1">
						{#each zone.list as entry (entry.id)}
							<button
								type="button"
								draggable={true}
								ondragstart={(event) => handleDragStart(event, entry)}
								ondragend={handleDragEnd}
								onclick={() => movePlayerByClick(entry)}
								class={`flex w-full cursor-grab items-center justify-between gap-2 rounded-lg border bg-background p-2.5 text-left text-sm shadow-xs transition-colors hover:bg-accent/50 active:cursor-grabbing ${
									entry.captain ? 'border-amber-500/40 bg-amber-500/5' : ''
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

	</section>
	{/if}
</section>

{#if selectedMatch}
	<MatchDetailsDialog
		match={authState.matches.find((item) => item.id === selectedMatch?.id) ?? selectedMatch}
		onClose={() => (selectedMatch = null)}
	/>
{/if}

<style>
	@keyframes team-builder-next-ready {
		0% {
			transform: scale(0.96);
		}
		65% {
			transform: scale(1.04);
		}
		100% {
			transform: scale(1);
		}
	}

	:global(.team-builder-next-ready) {
		animation: team-builder-next-ready 420ms ease-out;
	}

	@keyframes fearless-pulse {
		0%,
		100% {
			transform: scale(1);
		}
		50% {
			transform: scale(1.08);
		}
	}

	:global(.fearless-single-match) {
		animation: fearless-pulse 0.6s ease-in-out 1;
	}

	@media (prefers-reduced-motion: reduce) {
		:global(.team-builder-next-ready),
		:global(.fearless-single-match) {
			animation: none;
		}
	}
</style>
