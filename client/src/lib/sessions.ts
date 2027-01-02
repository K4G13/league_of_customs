import type { MatchSummary } from '#lib/types.js';

export interface SquadPlayer {
	key: string;
	name: string;
	avatar: number | null;
}

export interface SquadDiff {
	added: SquadPlayer[];
	removed: SquadPlayer[];
}

export interface MatchSquad {
	name: string;
	manual: boolean;
	keys: string[];
	players: SquadPlayer[];
	matches: MatchSummary[];
}

export interface MatchSession {
	key: string;
	name: string | null;
	date: number;
	squads: MatchSquad[];
	matchCount: number;
}

export const SESSION_GAP_MS = 4 * 60 * 60 * 1000;
const SQUAD_OVERLAP_MIN = 8;

const collator = new Intl.Collator('pl-PL', { sensitivity: 'base' });

function matchPlayers(match: MatchSummary): SquadPlayer[] {
	return (match.players ?? []).map((player) => ({
		key: player.key || player.name,
		name: player.name,
		avatar: player.avatar ?? null,
	}));
}

function mergePlayers(existing: SquadPlayer[], incoming: SquadPlayer[]): SquadPlayer[] {
	const byKey = new Map<string, SquadPlayer>(existing.map((player) => [player.key, player]));
	for (const player of incoming) {
		byKey.set(player.key, player);
	}
	return [...byKey.values()].sort((a, b) => collator.compare(a.name, b.name));
}

export function compareSquads(squad: MatchSquad, reference: MatchSquad): SquadDiff {
	const refKeys = new Set(reference.players.map((player) => player.key));
	const squadKeys = new Set(squad.players.map((player) => player.key));

	return {
		added: squad.players.filter((player) => !refKeys.has(player.key)),
		removed: reference.players.filter((player) => !squadKeys.has(player.key)),
	};
}

function groupAutomaticSessions(matches: readonly MatchSummary[]): MatchSession[] {
	const sessions: MatchSession[] = [];
	let currentSession: MatchSession | null = null;
	let currentSessionKeys: string[] = [];
	let previousEnd = 0;

	const chronological = [...matches].sort((a, b) => (a.date ?? 0) - (b.date ?? 0));

	for (const match of chronological) {
		const matchDate = match.date ?? 0;
		const players = matchPlayers(match);
		const keys = players.map((player) => player.key);
		const overlapWithSession =
			currentSessionKeys.length > 0 && keys.length > 0
				? keys.filter((key) => currentSessionKeys.includes(key)).length
				: SQUAD_OVERLAP_MIN;

		if (
			!currentSession ||
			matchDate - previousEnd > SESSION_GAP_MS ||
			overlapWithSession < SQUAD_OVERLAP_MIN
		) {
			currentSession = {
				key: '',
				name: null,
				date: matchDate,
				squads: [],
				matchCount: 0,
			};
			currentSessionKeys = keys;
			sessions.push(currentSession);
		}

		previousEnd = matchDate + (match.duration ?? 0) * 1000;
		currentSession.matchCount += 1;

		const manualName = match.squad?.trim() || '';

		let squad = manualName
			? currentSession.squads.find((item) => item.name === manualName)
			: currentSession.squads.find(
					(item) =>
						!item.manual &&
						keys.length > 0 &&
						keys.filter((key) => item.keys.includes(key)).length >= SQUAD_OVERLAP_MIN,
				);

		if (!squad) {
			squad = {
				name: manualName,
				manual: Boolean(manualName),
				keys,
				players: [],
				matches: [],
			};
			currentSession.squads.push(squad);
		}

		squad.players = mergePlayers(squad.players, players);
		squad.matches.push(match);
	}

	for (const session of sessions) {
		const firstMatch = session.squads
			.flatMap((squad) => squad.matches)
			.sort((a, b) => (a.date ?? 0) - (b.date ?? 0))[0];
		session.key = `auto:${session.date}:${firstMatch?.id ?? ''}`;
		let number = 0;
		for (const squad of session.squads) {
			if (squad.manual) continue;
			do {
				number += 1;
			} while (session.squads.some((other) => other.name === `Squad ${number}`));
			squad.name = `Squad ${number}`;
		}
	}

	return sessions.reverse();
}

export function groupSessions(matches: readonly MatchSummary[]): MatchSession[] {
	const automaticMatches = matches.filter((match) => !match.seriesId);
	const sessions = groupAutomaticSessions(automaticMatches);
	const explicitMatches = new Map<string, MatchSummary[]>();

	for (const match of matches) {
		if (!match.seriesId) continue;
		const group = explicitMatches.get(match.seriesId) ?? [];
		group.push(match);
		explicitMatches.set(match.seriesId, group);
	}

	for (const [key, groupMatches] of explicitMatches) {
		const groupedSquads = groupAutomaticSessions(
			groupMatches.map((match) => ({ ...match, seriesId: null })),
		).flatMap((session) => session.squads);
		sessions.push({
			key,
			name: groupMatches.find((match) => match.seriesName)?.seriesName ?? null,
			date: Math.min(...groupMatches.map((match) => match.date ?? 0)),
			squads: groupedSquads,
			matchCount: groupMatches.length,
		});
	}

	return sessions.sort((a, b) => b.date - a.date);
}
