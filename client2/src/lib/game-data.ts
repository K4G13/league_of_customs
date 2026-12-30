import type { MatchPlayerBrief, MatchSummary } from '#lib/types.js';

export interface PlayerGame {
	match: MatchSummary;
	player: MatchPlayerBrief;
	minutes: number;
	participation: number;
	goldShare: number;
	damageShare: number;
	killsPerDeath: number;
	csAt15: number | null;
	goldAt15: number | null;
	xpAt15: number | null;
	firstBlood: number;
	firstBloodDeath: number;
	soloKills: number;
	score: number;
}

export interface RankedPlayer {
	key: string;
	name: string;
	avatar: number | null;
	games: PlayerGame[];
	rating: number;
	place: number;
}

function calculateGame(match: MatchSummary, player: MatchPlayerBrief): PlayerGame {
	const allPlayers = match.players ?? [];
	const teammates = allPlayers.filter((other) => other.team === player.team);
	const opponent = player.role
		? allPlayers.find((other) => other.team !== player.team && other.role === player.role) ?? null
		: null;

	const durationMinutes = (match.duration ?? 0) / 60;
	const frameAt15 = match.frames?.[15];
	const kills = (match.events ?? []).filter((event) => event.type === 'CHAMPION_KILL');
	const firstBlood = kills[0];

	const pKills = player.k ?? 0;
	const pDeaths = player.d ?? 0;
	const pAssists = player.a ?? 0;
	const pDmg = player.dmg ?? 0;
	const pGold = player.gold ?? 0;
	const pVision = player.vision ?? 0;

	const teamKills = teammates.reduce((sum, mate) => sum + (mate.k ?? 0), 0);
	const teamDamage = teammates.reduce((sum, mate) => sum + (mate.dmg ?? 0), 0);
	const teamVision = teammates.reduce((sum, mate) => sum + (mate.vision ?? 0), 0);
	const teamGold = teammates.reduce((sum, mate) => sum + (mate.gold ?? 0), 0);

	const participation = teamKills > 0 ? (pKills + pAssists) / teamKills : 0;
	const damageShare = teamDamage > 0 ? pDmg / teamDamage : 0;
	const visionShare = teamVision > 0 ? pVision / teamVision : 0;
	const goldShare = teamGold > 0 ? pGold / teamGold : 0;

	const diffAt15 = (field: 'c' | 'g' | 'x'): number | null => {
		if (!frameAt15 || !opponent) return null;
		const own = frameAt15[field]?.[player.pid];
		const opp = frameAt15[field]?.[opponent.pid];
		if (own == null || opp == null) return null;
		return own - opp;
	};

	const soloKills = kills.filter(
		(event) => event.killerId === player.pid && !event.assistingParticipantIds?.length,
	).length;

	const kda = (pKills + pAssists) / Math.max(pDeaths, 1);
	const score =
		(30 * Math.min(kda, 6)) / 6 +
		30 * participation +
		25 * Math.min(Math.max(damageShare, visionShare) / 0.35, 1) +
		(player.win ? 15 : 0);

	return {
		match,
		player,
		minutes: durationMinutes,
		participation,
		goldShare,
		damageShare,
		killsPerDeath: kda,
		csAt15: diffAt15('c'),
		goldAt15: diffAt15('g'),
		xpAt15: diffAt15('x'),
		firstBlood: firstBlood
			? Number(
					firstBlood.killerId === player.pid ||
						Boolean(firstBlood.assistingParticipantIds?.includes(player.pid)),
				)
			: 0,
		firstBloodDeath: Number(firstBlood?.victimId === player.pid),
		soloKills,
		score,
	};
}

export function rankPlayers(matches: readonly MatchSummary[]): RankedPlayer[] {
	const byKey = new Map<
		string,
		{ key: string; name: string; avatar: number | null; games: PlayerGame[] }
	>();
	const chronological = [...matches].sort((a, b) => (a.date ?? 0) - (b.date ?? 0));

	for (const match of chronological) {
		for (const player of match.players ?? []) {
			const key = player.key || player.name;
			let entry = byKey.get(key);
			if (!entry) {
				entry = { key, name: player.name, avatar: player.avatar ?? null, games: [] };
				byKey.set(key, entry);
			}
			entry.name = player.name;
			entry.avatar = player.avatar ?? entry.avatar;
			entry.games.push(calculateGame(match, player));
		}
	}

	return [...byKey.values()]
		.map((player) => ({
			...player,
			rating:
				(player.games.reduce((sum, game) => sum + game.score, 0) + 250) /
				(player.games.length + 5),
			place: 0,
		}))
		.sort((a, b) => b.rating - a.rating)
		.map((player, index) => ({ ...player, place: index + 1 }));
}

export function percentage(value: number): string {
	return `${(value * 100).toFixed(1)}%`;
}

export function winRatio(games: readonly PlayerGame[]): number {
	if (!games.length) return 0;
	const wins = games.filter((game) => game.player.win).length;
	return wins / games.length;
}

export function kdaNumber(games: readonly PlayerGame[]): number {
	const totals = games.reduce(
		(sum, game) => ({
			k: sum.k + (game.player.k ?? 0),
			d: sum.d + (game.player.d ?? 0),
			a: sum.a + (game.player.a ?? 0),
		}),
		{ k: 0, d: 0, a: 0 },
	);
	return (totals.k + totals.a) / Math.max(totals.d, 1);
}

export function kdaText(games: readonly PlayerGame[]): string {
	return kdaNumber(games).toFixed(2);
}

export function averagePerMinute(
	games: readonly PlayerGame[],
	field: 'cs' | 'gold' | 'dmg' | 'wards' | 'pinks' | 'cleared' | 'vision',
): string {
	const minutes = games.reduce((sum, game) => sum + game.minutes, 0);
	const total = games.reduce((sum, game) => sum + (game.player[field] ?? 0), 0);
	return minutes > 0 ? (total / minutes).toFixed(2) : '0.00';
}

export function average(games: readonly PlayerGame[], selector: (game: PlayerGame) => number): number {
	if (!games.length) return 0;
	return games.reduce((sum, game) => sum + selector(game), 0) / games.length;
}

export function bestGame(
	games: readonly PlayerGame[],
	selector: (game: PlayerGame) => number,
): PlayerGame | null {
	if (!games.length) return null;
	return games.reduce((best, game) => (selector(game) > selector(best) ? game : best));
}

export function earlyGameDifference(
	games: readonly PlayerGame[],
	field: 'csAt15' | 'goldAt15' | 'xpAt15',
): string {
	const values = games.map((game) => game[field]).filter((v): v is number => v !== null);
	if (!values.length) return '—';
	const avg = values.reduce((sum, v) => sum + v, 0) / values.length;
	return `${avg > 0 ? '+' : ''}${avg.toFixed(1)}`;
}
