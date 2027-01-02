import type { Database } from './db/types.js';
import type { MatchSummary } from '#lib/types.js';

interface RawRuneSelection {
	perk?: number;
}

interface RawRuneStyle {
	description?: string;
	style?: number;
	selections?: RawRuneSelection[];
}

interface RawParticipant {
	participantId: number;
	teamId: number;
	championId: number;
	spell1Id: number;
	spell2Id: number;
	perks?: {
		styles?: RawRuneStyle[];
		statPerks?: Record<string, number | undefined>;
	};
	stats?: Record<string, number | boolean | undefined>;
	gameName?: string;
	riotIdGameName?: string;
	summonerName?: string;
	profileIcon?: number;
	puuid?: string;
}

interface RawParticipantIdentity {
	participantId: number;
	player?: {
		gameName?: string;
		riotIdGameName?: string;
		summonerName?: string;
		profileIcon?: number;
		puuid?: string;
	};
}

interface RawTeam {
	teamId: number;
	bans?: { championId: number }[];
	towerKills?: number;
	inhibitorKills?: number;
	baronKills?: number;
	dragonKills?: number;
	riftHeraldKills?: number;
	hordeKills?: number;
}

interface RawParticipantFrame {
	participantId: number;
	totalGold: number;
	xp: number;
	minionsKilled: number;
	jungleMinionsKilled: number;
	position?: { x: number; y: number };
}

interface RawTimelineFrame {
	timestamp: number;
	events?: { type: string; [key: string]: unknown }[];
	participantFrames?: Record<string, RawParticipantFrame>;
}

interface RawGame {
	info?: {
		gameId: number | string;
		gameCreation: number;
		gameDuration: number;
		participants?: RawParticipant[];
		teams?: RawTeam[];
	};
	gameId?: number | string;
	gameCreation?: number;
	gameDuration?: number;
	participants?: RawParticipant[];
	participantIdentities?: RawParticipantIdentity[];
	teams?: RawTeam[];
	timeline?: { frames?: RawTimelineFrame[] };
	buys?: { name: string; t: number; item: number }[] | null;
}

const TRACKED_EVENT_TYPES = new Set([
	'CHAMPION_KILL',
	'BUILDING_KILL',
	'ELITE_MONSTER_KILL',
	'ITEM_PURCHASED',
	'ITEM_UNDO',
]);

function participantRunes(
	participant: RawParticipant,
	stats: Record<string, number | boolean | undefined>,
) {
	const styles = participant.perks?.styles;
	if (Array.isArray(styles) && styles.length > 0) {
		const primary = styles.find((item) => item.description === 'primaryStyle') ?? styles[0];
		const secondary = styles.find((item) => item.description === 'subStyle') ?? styles[1];
		return {
			primary: {
				style: primary?.style ?? 0,
				selections: (primary?.selections ?? [])
					.map((item) => item.perk)
					.filter((perk): perk is number => Boolean(perk)),
			},
			secondary: {
				style: secondary?.style ?? 0,
				selections: (secondary?.selections ?? [])
					.map((item) => item.perk)
					.filter((perk): perk is number => Boolean(perk)),
			},
			shards: Object.values(participant.perks?.statPerks ?? {}).filter(
				(shard): shard is number => Boolean(shard),
			),
		};
	}

	const num = (key: string) => Number(stats[key] ?? 0);
	const primary = [num('perk0'), num('perk1'), num('perk2'), num('perk3')].filter(Boolean);
	const secondary = [num('perk4'), num('perk5')].filter(Boolean);
	const primaryStyle = num('perkPrimaryStyle');
	const subStyle = num('perkSubStyle');

	if (!primaryStyle && !subStyle && primary.length === 0 && secondary.length === 0) {
		return null;
	}

	return {
		primary: { style: primaryStyle, selections: primary },
		secondary: { style: subStyle, selections: secondary },
		shards: [num('statPerk0'), num('statPerk1'), num('statPerk2')].filter(Boolean),
	};
}

export function normalizeMatch(raw: RawGame) {
	const info = raw.info ?? raw;
	const identities = raw.participantIdentities ?? [];

	const players = (info.participants ?? []).map((participant) => {
		const stats = (participant.stats ?? participant) as Record<string, number | boolean | undefined>;
		const who =
			identities.find((entry) => entry.participantId === participant.participantId)?.player ??
			participant;
		const name = who.gameName || who.riotIdGameName || who.summonerName || '?';
		const num = (key: string) => Number(stats[key] ?? 0);

		return {
			avatar: who.profileIcon ?? null,
			spells: [participant.spell1Id, participant.spell2Id],
			runes: participantRunes(participant, stats),
			wards: num('wardsPlaced'),
			pinks: num('visionWardsBoughtInGame'),
			cleared: num('wardsKilled'),
			penta: num('pentaKills'),
			pid: participant.participantId,
			items: [0, 1, 2, 3, 4, 5, 6].map((index) => num(`item${index}`)),
			name,
			key: who.puuid || name,
			team: participant.teamId,
			champ: participant.championId,
			win: Boolean(stats.win),
			k: num('kills'),
			d: num('deaths'),
			a: num('assists'),
			dmg: num('totalDamageDealtToChampions'),
			taken: num('totalDamageTaken'),
			gold: num('goldEarned'),
			cs: num('totalMinionsKilled') + num('neutralMinionsKilled'),
			vision: num('visionScore'),
			role: undefined as string | undefined,
		};
	});

	if (players.length !== 10) {
		throw new Error('To nie jest mecz 5v5 (brak 10 graczy).');
	}

	const teams = (info.teams ?? []).map((team) => ({
		team: team.teamId,
		bans: (team.bans ?? []).map((ban) => ban.championId).filter((champId) => champId > 0),
		tower: team.towerKills,
		inhib: team.inhibitorKills,
		baron: team.baronKills,
		dragon: team.dragonKills,
		herald: team.riftHeraldKills,
		grubs: team.hordeKills,
	}));

	const rawFrames = raw.timeline?.frames ?? [];
	const events = raw.timeline?.frames
		? rawFrames.flatMap((frame) => frame.events ?? []).filter((event) => TRACKED_EVENT_TYPES.has(event.type))
		: null;

	const frames = rawFrames.map((frame) => {
		const out: {
			t: number;
			g: Record<number, number>;
			x: Record<number, number>;
			c: Record<number, number>;
		} = { t: frame.timestamp, g: {}, x: {}, c: {} };

		for (const pFrame of Object.values(frame.participantFrames ?? {})) {
			out.g[pFrame.participantId] = pFrame.totalGold;
			out.x[pFrame.participantId] = pFrame.xp;
			out.c[pFrame.participantId] = pFrame.minionsKilled + pFrame.jungleMinionsKilled;
		}
		return out;
	});

	// Przypisanie ról: smite = dżungla, najmniej CS = wsparcie, reszta według pozycji na mapie.
	const early = rawFrames.slice(2, 10);
	const csAt10 = (player: (typeof players)[number]) =>
		frames[Math.min(10, frames.length - 1)]?.c[player.pid] ?? 0;
	const laneScore = (player: (typeof players)[number]) =>
		early.reduce((acc, frame) => {
			const pFrame = Object.values(frame.participantFrames ?? {}).find(
				(entry) => entry.participantId === player.pid,
			);
			return acc + (pFrame?.position ? pFrame.position.y - pFrame.position.x : 0);
		}, 0);

	if (early.length > 0) {
		for (const teamId of [100, 200]) {
			let remaining = players.filter((player) => player.team === teamId);
			const jungler = remaining.find((player) => player.spells.includes(11));
			if (jungler) {
				jungler.role = 'JUNGLE';
				remaining = remaining.filter((player) => player !== jungler);
			}
			const support = [...remaining].sort((a, b) => csAt10(a) - csAt10(b))[0];
			if (support) {
				support.role = 'SUPPORT';
				remaining = remaining
					.filter((player) => player !== support)
					.sort((a, b) => laneScore(b) - laneScore(a));
			}
			if (remaining.length === 3) {
				['TOP', 'MID', 'BOT'].forEach((role, index) => {
					remaining[index].role = role;
				});
			}
		}
	}

	const buys = raw.buys
		? raw.buys.map((buy) => ({
				pid: players.find((player) => player.name === buy.name)?.pid,
				t: buy.t,
				item: buy.item,
			}))
		: null;

	return {
		v: 5,
		buys,
		frames,
		id: String(info.gameId),
		date: info.gameCreation,
		duration: info.gameDuration,
		players,
		teams,
		events,
	};
}

export async function saveNormalizedMatch(db: Database, raw: RawGame) {
	const match = normalizeMatch(raw) as ReturnType<typeof normalizeMatch> & {
		excluded?: boolean;
		seriesId?: string | null;
		seriesName?: string | null;
	};
	const old = await db.oldMatch(match.id);
	if (old) {
		const parsedOld = JSON.parse(old.data) as {
			buys?: typeof match.buys;
			excluded?: boolean;
			seriesId?: string | null;
			seriesName?: string | null;
		};
		if (!match.buys && parsedOld.buys) {
			match.buys = parsedOld.buys;
		}
		if (parsedOld.excluded) {
			match.excluded = true;
		}
		if (parsedOld.seriesId) {
			match.seriesId = parsedOld.seriesId;
			match.seriesName = parsedOld.seriesName ?? null;
		}
	}
	await db.saveMatch(match.id, JSON.stringify(match));
	return match;
}

export async function setMatchExcluded(
	db: Database,
	id: string,
	excluded: boolean,
): Promise<boolean> {
	const existing = await db.oldMatch(id);
	if (!existing) return false;
	const parsed = JSON.parse(existing.data) as Record<string, unknown>;
	parsed.excluded = excluded;
	await db.saveMatch(id, JSON.stringify(parsed));
	return true;
}

export async function updateMatchSeries(
	db: Database,
	id: string,
	seriesId: string | null,
	seriesName: string | null,
): Promise<boolean> {
	const existing = await db.oldMatch(id);
	if (!existing) return false;
	const match = JSON.parse(existing.data) as Record<string, unknown>;
	if (seriesId === null) {
		delete match.seriesId;
		delete match.seriesName;
	} else {
		match.seriesId = seriesId;
		match.seriesName = seriesName;
	}
	await db.saveMatch(id, JSON.stringify(match));
	return true;
}

export async function listMatches(db: Database): Promise<MatchSummary[]> {
	const rows = await db.allMatches();
	return rows.map((row) => ({
		...(JSON.parse(row.data) as MatchSummary),
		squad: row.squad,
	}));
}
