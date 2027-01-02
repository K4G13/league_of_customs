import { requestJson } from '#lib/api.js';
import { requestConnectorJson } from '#lib/connector.svelte.js';
import type { BootstrapResponse, MatchSummary, Member, User } from '#lib/types.js';

export const authState = $state<{
	loading: boolean;
	error: string;
	memberError: string;
	user: User;
	previewAsMember: boolean;
	members: Member[];
	matches: MatchSummary[];
	currentSeriesId: string | null;
	requiredRole: string;
	importing: boolean;
	importStatus: string;
	importIsError: boolean;
}>({
	loading: true,
	error: '',
	memberError: '',
	user: {},
	previewAsMember: false,
	members: [],
	matches: [],
	currentSeriesId: null,
	requiredRole: '',
	importing: false,
	importStatus: '',
	importIsError: false,
});

export function getEffectiveUser(): User {
	if (authState.user.admin && authState.previewAsMember) {
		return { ...authState.user, admin: false };
	}
	return authState.user;
}

export function getActiveMatches(): MatchSummary[] {
	return authState.matches.filter((match) => !match.excluded);
}

export function getCurrentMember(): Member | null {
	if (!authState.user.id) return null;
	return authState.members.find((member) => member.id === authState.user.id) ?? null;
}

let loadPromise: Promise<void> | null = null;

export function loadAuth(): Promise<void> {
	if (loadPromise) return loadPromise;

	authState.loading = true;
	authState.error = '';
	authState.memberError = '';

	loadPromise = (async () => {
		try {
			const data = await requestJson<BootstrapResponse>('/api/bootstrap');
			authState.user = data.user ?? {};
			authState.members = data.members ?? [];
			authState.matches = data.matches ?? [];
			authState.currentSeriesId = data.currentSeriesId ?? null;
			authState.memberError = data.memberError ?? '';
			authState.requiredRole = data.requiredRole ?? '';
		} catch (error) {
			authState.error =
				error instanceof Error ? error.message : 'Nie udało się sprawdzić sesji Discord.';
		} finally {
			authState.loading = false;
			loadPromise = null;
		}
	})();

	return loadPromise;
}

export async function refreshMatches(): Promise<void> {
	const matches = await requestJson<MatchSummary[]>('/api/matches');
	authState.matches = matches;
}

export async function refreshMembers(): Promise<void> {
	try {
		authState.members = await requestJson<Member[]>('/api/members');
		authState.memberError = '';
	} catch (error) {
		authState.memberError =
			error instanceof Error ? error.message : 'Nie udało się odświeżyć listy członków.';
		throw error;
	}
}

export async function saveLinkedAccount(puuid: string | null): Promise<void> {
	const normalized = puuid || null;
	await requestJson('/api/link', { puuid: normalized });
	authState.user = { ...authState.user, puuid: normalized };
	if (authState.user.id) {
		authState.members = authState.members.map((member) =>
			member.id === authState.user.id ? { ...member, puuid: normalized } : member,
		);
	}
}

export async function saveDiscordConfig(
	guild: string,
	role: string,
): Promise<{ count: number; members: Member[] }> {
	const result = await requestJson<{ count: number; members: Member[] }>('/api/config', {
		guild,
		role,
	});
	authState.user = { ...authState.user, guild, role };
	authState.members = result.members;
	authState.memberError = '';
	return result;
}

export async function unlinkAllAccounts(): Promise<void> {
	await requestJson('/api/unlink', {});
	authState.user = { ...authState.user, puuid: null };
	authState.members = authState.members.map((member) => ({ ...member, puuid: null }));
}

export async function unlinkMemberAccount(memberId: string): Promise<void> {
	await requestJson('/api/unlink', { memberId });
	authState.members = authState.members.map((member) =>
		member.id === memberId ? { ...member, puuid: null } : member,
	);
	if (authState.user.id === memberId) {
		authState.user = { ...authState.user, puuid: null };
	}
}

export async function deleteMatch(matchId: string): Promise<void> {
	await requestJson('/api/delete', { id: matchId });
	authState.matches = authState.matches.filter((match) => String(match.id) !== String(matchId));
}

export async function deleteAllMatches(): Promise<void> {
	await requestJson('/api/delete', { all: true });
	authState.matches = [];
}

export async function setMatchExcluded(matchId: string, excluded: boolean): Promise<void> {
	await requestJson('/api/exclude', { id: matchId, excluded });
	authState.matches = authState.matches.map((match) =>
		String(match.id) === String(matchId) ? { ...match, excluded } : match,
	);
}

export async function saveSquad(matchId: string, squadName: string): Promise<void> {
	const normalized = squadName.trim() || null;
	await requestJson('/api/squad', { id: matchId, squad: normalized });
	authState.matches = authState.matches.map((match) =>
		String(match.id) === String(matchId) ? { ...match, squad: normalized } : match,
	);
}

function storeMatch(match: MatchSummary): void {
	const previous = authState.matches.find((item) => String(item.id) === String(match.id));
	authState.matches = [
		...authState.matches.filter((item) => String(item.id) !== String(match.id)),
		{ ...match, squad: match.squad ?? previous?.squad ?? null },
	];
}

async function fetchAndSaveGame(gameId: string): Promise<MatchSummary> {
	const rawGame = await requestConnectorJson<unknown>(`/game/${gameId}`);
	return requestJson<MatchSummary>('/api/matches', rawGame);
}

export async function importMatchById(rawMatchId: string): Promise<boolean> {
	const cleaned = rawMatchId.trim().replace(/^\D+\d_/, '');
	if (!/^\d+$/.test(cleaned)) {
		authState.importIsError = true;
		authState.importStatus = 'Wpisz prawidłowe ID meczu (np. 1234567890 lub EUN1_1234567890).';
		return false;
	}

	authState.importing = true;
	authState.importIsError = false;
	authState.importStatus = `Pobieram mecz ${cleaned} z connectora…`;
	try {
		const saved = await fetchAndSaveGame(cleaned);
		storeMatch(saved);
		authState.importStatus = `Dodano mecz ${cleaned}.`;
		return true;
	} catch (error) {
		authState.importIsError = true;
		authState.importStatus =
			error instanceof Error ? error.message : 'Nie udało się pobrać meczu.';
		return false;
	} finally {
		authState.importing = false;
	}
}

export async function importRecentMatches(): Promise<void> {
	authState.importing = true;
	authState.importIsError = false;
	authState.importStatus = 'Szukam customów w kliencie League of Legends…';

	try {
		const foundGames = await requestConnectorJson<{ id: string | number }[]>('/games');
		const existingIds = new Set(
			authState.matches
				.filter((match) => match.v === 5 && Boolean(match.events))
				.map((match) => String(match.id)),
		);
		const newGames = foundGames.filter((game) => !existingIds.has(String(game.id)));

		for (let index = 0; index < newGames.length; index += 1) {
			const gameId = String(newGames[index].id);
			authState.importStatus = `Dodaję mecz ${index + 1} z ${newGames.length} (${gameId})…`;
			const saved = await fetchAndSaveGame(gameId);
			storeMatch(saved);
		}

		authState.importStatus =
			newGames.length > 0
				? `Wykryto customów: ${foundGames.length}. Dodano nowych: ${newGames.length}.`
				: `Wykryto customów: ${foundGames.length}. Brak nowych meczów do dodania.`;
	} catch (error) {
		authState.importIsError = true;
		authState.importStatus =
			error instanceof Error ? error.message : 'Nie udało się pobrać nowych meczów.';
	} finally {
		authState.importing = false;
	}
}
