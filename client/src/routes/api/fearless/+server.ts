import { json } from '@sveltejs/kit';
import { groupSessions } from '#lib/sessions.js';
import {
	EMPTY_FEARLESS_STATE,
	fearlessStateKey,
	getCurrentFearlessSession,
	getFearlessChampionIds,
	isCompletedMatch,
	parseFearlessState,
} from '#lib/fearless.js';
import { listMatches } from '#lib/server/matches.js';
import { getSeriesManagementConfig } from '#lib/server/series-config.js';
import { jsonError, requireAdmin, requireMember } from '#lib/server/guards.js';
import type { Database } from '#lib/server/db/types.js';
import type { MatchSummary } from '#lib/types.js';
import type { RequestHandler } from './$types';

type CurrentSession = {
	key: string;
	date: number;
	matches: MatchSummary[];
};

type MatchRange = {
	key: string;
	seriesKeys: string[];
	matches: MatchSummary[];
	legacySessionKey?: string;
};

function currentSession(
	matches: readonly MatchSummary[],
	currentSeriesId: string | null,
): CurrentSession | null {
	const session = getCurrentFearlessSession(matches, currentSeriesId);
	if (!session) return null;
	return {
		key: session.key,
		date: session.date,
		matches: session.squads.flatMap((squad) => squad.matches),
	};
}

function canonicalSessionsKey(keys: readonly string[]): string {
	const uniqueSorted = [...new Set(keys)].sort();
	return uniqueSorted.length === 1
		? `session:${uniqueSorted[0]}`
		: `sessions:${uniqueSorted.join('|')}`;
}

function selectSeriesRange(
	matches: readonly MatchSummary[],
	seriesKeys: readonly string[],
): MatchRange | null {
	const uniqueKeys = [...new Set(seriesKeys.map((key) => key.trim()).filter(Boolean))].sort();
	if (uniqueKeys.length === 0) return null;

	const eligibleMatches = matches.filter((match) => !match.excluded);
	const allSessions = groupSessions(eligibleMatches);
	const selectedSessions = uniqueKeys
		.map((key) => allSessions.find((session) => session.key === key))
		.filter((session): session is NonNullable<typeof session> => Boolean(session));

	if (selectedSessions.length === 0) return null;

	const matchMap = new Map<string, MatchSummary>();
	for (const session of selectedSessions) {
		for (const squad of session.squads) {
			for (const match of squad.matches) {
				if (isCompletedMatch(match)) {
					matchMap.set(match.id, match);
				}
			}
		}
	}

	const selectedMatches = [...matchMap.values()];
	const resolvedKeys = selectedSessions.map((session) => session.key).sort();
	const legacySessionKey =
		selectedSessions.length === 1 ? String(selectedSessions[0].date) : undefined;

	return {
		key: canonicalSessionsKey(resolvedKeys),
		seriesKeys: resolvedKeys,
		matches: selectedMatches,
		legacySessionKey,
	};
}

function selectDateRange(
	matches: readonly MatchSummary[],
	start: number,
	end: number,
): MatchRange {
	const eligibleMatches = matches.filter((match) => !match.excluded);
	const selectedMatches = eligibleMatches.filter(
		(match) =>
			isCompletedMatch(match) &&
			(match.date ?? 0) >= start &&
			(match.date ?? 0) < end,
	);
	const selectedIds = new Set(selectedMatches.map((match) => match.id));
	const legacySession = groupSessions(
		matches.filter((match) => !match.excluded && isCompletedMatch(match)),
	).find((session) => {
		const sessionMatches = session.squads.flatMap((squad) => squad.matches);
		return (
			sessionMatches.length === selectedMatches.length &&
			sessionMatches.every((match) => selectedIds.has(match.id))
		);
	});
	const legacySessionKey = legacySession ? String(legacySession.date) : undefined;

	return {
		key: `range:${start}:${end}`,
		seriesKeys: [],
		matches: selectedMatches,
		legacySessionKey,
	};
}

function parseRange(start: unknown, end: unknown): { start: number; end: number } | null {
	if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end)) return null;
	const rangeStart = Number(start);
	const rangeEnd = Number(end);
	if (rangeStart < 0 || rangeEnd <= rangeStart) return null;
	return { start: rangeStart, end: rangeEnd };
}

async function loadState(
	db: Database,
	sessionKey: string,
	legacySessionKey?: string,
) {
	const key = fearlessStateKey(sessionKey);
	const rows = await db.cfgAll();
	const row =
		rows.find((item) => item.k === key) ??
		(legacySessionKey
			? rows.find((item) => item.k === fearlessStateKey(legacySessionKey))
			: undefined);
	return parseFearlessState(row?.v);
}

export const GET: RequestHandler = async ({ cookies, url }) => {
	const auth = await requireMember(cookies);
	if ('error' in auth) return auth.error;

	try {
		const seriesKeysParam = url.searchParams.get('seriesKeys');
		const singleSeriesParam = url.searchParams.get('series');
		if (seriesKeysParam !== null || singleSeriesParam !== null) {
			const keys = seriesKeysParam
				? seriesKeysParam.split(',').filter(Boolean)
				: singleSeriesParam
					? [singleSeriesParam]
					: [];
			const selected = selectSeriesRange(await listMatches(auth.db), keys);
			if (!selected) return jsonError('Wybrana seria nie istnieje.', 409);
			return json({
				sessionKey: selected.key,
				seriesKeys: selected.seriesKeys,
				state: await loadState(auth.db, selected.key, selected.legacySessionKey),
			});
		}

		const startParam = url.searchParams.get('start');
		const endParam = url.searchParams.get('end');
		if (startParam === null && endParam === null) {
			const matches = await listMatches(auth.db);
			const config = await getSeriesManagementConfig(auth.db);
			const session = currentSession(matches, config.currentSeriesId);
			if (!session) return json({ sessionKey: null, state: EMPTY_FEARLESS_STATE });
			const key = canonicalSessionsKey([session.key]);
			return json({
				sessionKey: key,
				seriesKeys: [session.key],
				state: await loadState(auth.db, key, String(session.date)),
			});
		}

		const range = parseRange(
			startParam === null ? null : Number(startParam),
			endParam === null ? null : Number(endParam),
		);
		if (!range) return jsonError('Nieprawidłowy zakres dat Fearless.', 400);
		const selected = selectDateRange(await listMatches(auth.db), range.start, range.end);
		return json({
			sessionKey: selected.key,
			state: await loadState(auth.db, selected.key, selected.legacySessionKey),
		});
	} catch (error) {
		return jsonError(error instanceof Error ? error.message : 'Błąd pobierania stanu Fearless.', 500);
	}
};

export const POST: RequestHandler = async ({ request, cookies }) => {
	const auth = await requireAdmin(cookies);
	if ('error' in auth) return auth.error;

	try {
		const body = (await request.json()) as {
			sessionKey?: unknown;
			action?: unknown;
			championId?: unknown;
			start?: unknown;
			end?: unknown;
			seriesKey?: unknown;
			seriesKeys?: unknown;
		};
		if (
			typeof body.sessionKey !== 'string' ||
			!['reset', 'add', 'remove'].includes(String(body.action))
		) {
			return jsonError('Nieprawidłowa operacja Fearless.', 400);
		}

		const matches = await listMatches(auth.db);
		let selected: MatchRange | null = null;

		if (Array.isArray(body.seriesKeys) && body.seriesKeys.every((k) => typeof k === 'string')) {
			selected = selectSeriesRange(matches, body.seriesKeys);
		} else if (typeof body.seriesKey === 'string') {
			selected = selectSeriesRange(matches, [body.seriesKey]);
		} else {
			const range = parseRange(body.start, body.end);
			if (!range) return jsonError('Nieprawidłowa operacja Fearless.', 400);
			selected = selectDateRange(matches, range.start, range.end);
		}

		if (!selected) return jsonError('Wybrana seria nie istnieje.', 409);
		if (body.sessionKey !== selected.key) {
			return jsonError('Zakres meczów się zmienił. Odśwież widok Fearless.', 409);
		}
		if (body.action === 'remove') {
			const config = await getSeriesManagementConfig(auth.db);
			const current = currentSession(matches, config.currentSeriesId);
			const currentIds = new Set(current?.matches.map((match) => match.id) ?? []);
			if (
				!current ||
				current.matches.length !== selected.matches.length ||
				selected.matches.some((match) => !currentIds.has(match.id))
			) {
				return jsonError('Postać można usunąć tylko z banów aktualnej serii.', 409);
			}
		}

		const key = fearlessStateKey(selected.key);
		let state = await loadState(auth.db, selected.key, selected.legacySessionKey);
		if (body.action === 'reset') {
			state = { clearedAt: Date.now(), added: [], removed: [] };
		} else {
			if (!Number.isSafeInteger(body.championId) || Number(body.championId) <= 0) {
				return jsonError('Wybierz prawidłowego championa.', 400);
			}

			const championId = Number(body.championId);
			if (body.action === 'add') {
				state = {
					...state,
					added: [...new Set([...state.added, championId])],
					removed: state.removed.filter((id) => id !== championId),
				};
			} else {
				const playedInSession = selected.matches.some(
					(match) =>
						(match.date ?? 0) > state.clearedAt &&
						(match.players ?? []).some((player) => player.champ === championId),
				);
				state = {
					...state,
					added: state.added.filter((id) => id !== championId),
					removed: playedInSession
						? [...new Set([...state.removed, championId])]
						: state.removed,
				};
			}
		}

		await auth.db.setCfg(key, JSON.stringify(state));
		return json({
			sessionKey: selected.key,
			state,
			championIds: getFearlessChampionIds(selected.matches, state),
		});
	} catch (error) {
		return jsonError(error instanceof Error ? error.message : 'Błąd zapisu stanu Fearless.', 500);
	}
};
