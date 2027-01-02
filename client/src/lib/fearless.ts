import type { MatchSummary } from '#lib/types.js';
import { groupSessions, type MatchSession } from '#lib/sessions.js';

export interface FearlessState {
	clearedAt: number;
	added: number[];
	removed: number[];
}

export const EMPTY_FEARLESS_STATE: FearlessState = {
	clearedAt: 0,
	added: [],
	removed: [],
};

export function isCompletedMatch(match: Pick<MatchSummary, 'duration'>): boolean {
	return typeof match.duration === 'number' && match.duration > 0;
}

export function getCurrentFearlessSession(
	matches: readonly MatchSummary[],
	currentSeriesId?: string | null,
): MatchSession | null {
	const sessions = groupSessions(
		matches.filter((match) => !match.excluded && isCompletedMatch(match)),
	);
	return sessions.find((session) => session.key === currentSeriesId) ?? sessions[0] ?? null;
}

export function fearlessStateKey(sessionKey: string): string {
	return `fearless:${sessionKey}`;
}

export function parseFearlessState(value?: string): FearlessState {
	if (!value) return { ...EMPTY_FEARLESS_STATE, added: [], removed: [] };

	let parsed: unknown;
	try {
		parsed = JSON.parse(value);
	} catch {
		throw new Error('Zapisany stan Fearless ma nieprawidłowy format JSON.');
	}

	if (typeof parsed !== 'object' || parsed === null) {
		throw new Error('Zapisany stan Fearless ma nieprawidłowy format.');
	}

	const candidate = parsed as Record<string, unknown>;
	const championIds = (field: string): number[] => {
		const ids = candidate[field];
		if (!Array.isArray(ids) || !ids.every((id) => Number.isSafeInteger(id) && Number(id) > 0)) {
			throw new Error(`Zapisany stan Fearless ma nieprawidłową listę ${field}.`);
		}
		return [...new Set(ids as number[])];
	};

	if (!Number.isSafeInteger(candidate.clearedAt) || Number(candidate.clearedAt) < 0) {
		throw new Error('Zapisany stan Fearless ma nieprawidłową datę resetu.');
	}

	return {
		clearedAt: Number(candidate.clearedAt),
		added: championIds('added'),
		removed: championIds('removed'),
	};
}

export function getFearlessChampionIds(
	matches: readonly MatchSummary[],
	state: FearlessState,
): number[] {
	const championIds = new Set<number>();
	for (const match of matches) {
		if (!isCompletedMatch(match) || (match.date ?? 0) <= state.clearedAt) continue;
		for (const player of match.players ?? []) {
			if (Number.isSafeInteger(player.champ) && player.champ > 0) {
				championIds.add(player.champ);
			}
		}
	}

	for (const championId of state.added) championIds.add(championId);
	for (const championId of state.removed) championIds.delete(championId);
	return [...championIds].sort((a, b) => a - b);
}
