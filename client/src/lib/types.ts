export interface User {
	id?: string;
	admin?: boolean;
	member?: boolean;
	puuid?: string | null;
	guild?: string;
	role?: string;
}

export interface Member {
	id: string;
	nick: string;
	discordAvatar: string | null;
	avatarUrl?: string | null;
	puuid: string | null;
}

export interface PlayerRunes {
	primary: { style: number; selections: number[] };
	secondary: { style: number; selections: number[] };
	shards: number[];
}

export interface RuneInfo {
	id: number;
	name: string;
	icon: string;
}

export interface MatchPlayerBrief {
	pid: number;
	key?: string;
	team: number;
	champ: number;
	name: string;
	win: boolean;
	k?: number;
	d?: number;
	a?: number;
	dmg?: number;
	taken?: number;
	gold?: number;
	cs?: number;
	vision?: number;
	wards?: number;
	pinks?: number;
	cleared?: number;
	penta?: number;
	avatar?: number | null;
	role?: string;
	items?: number[];
	runes?: PlayerRunes | null;
}

export type PlayerDisplayMode = 'league' | 'discord' | 'both';

export interface MatchEvent {
	type: string;
	timestamp: number;
	killerId?: number;
	victimId?: number;
	assistingParticipantIds?: number[];
	teamId?: number;
	buildingType?: string;
	laneType?: string;
	monsterType?: string;
}

export interface MatchFrame {
	t: number;
	g: Record<number, number>;
	x: Record<number, number>;
	c: Record<number, number>;
}

export interface MatchTeamInfo {
	team: number;
	bans?: number[];
	tower?: number;
	inhib?: number;
	baron?: number;
	dragon?: number;
	herald?: number;
	grubs?: number;
}

export interface MatchSummary {
	id: string;
	v?: number;
	date?: number;
	duration?: number;
	squad?: string | null;
	seriesId?: string | null;
	seriesName?: string | null;
	excluded?: boolean;
	players?: MatchPlayerBrief[];
	teams?: MatchTeamInfo[];
	frames?: MatchFrame[];
	events?: MatchEvent[] | null;
}

export interface ChampionInfo {
	id: string;
	key: string;
	name: string;
	tags?: string[];
}

export interface BootstrapResponse {
	user: User;
	members: Member[];
	matches: MatchSummary[];
	memberError: string;
	requiredRole: string;
	currentSeriesId: string | null;
}

export type ConnectorConnectionState = 'connected' | 'no_lol' | 'disconnected';

export interface ConnectorStatusResponse {
	ok: boolean;
	version: string;
	lcuConnected: boolean;
	summoner: string | null;
	phase: string | null;
	inGame: boolean;
	error: string | null;
}
