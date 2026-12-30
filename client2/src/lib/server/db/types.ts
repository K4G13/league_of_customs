export interface MatchRow {
	id: string;
	data: string;
	squad: string | null;
}

export interface ConfigRow {
	k: string;
	v: string;
}

export interface UserRow {
	id: string;
	nick: string;
	puuid: string | null;
}

export interface PuuidRow {
	puuid: string | null;
}

export interface SessionRow {
	id: string;
}

export interface Database {
	allMatches(): Promise<MatchRow[]>;
	oldMatch(id: string): Promise<{ data: string } | null>;
	saveMatch(id: string, data: string): Promise<void>;
	updateSquad(id: string, squad: string | null): Promise<void>;
	deleteMatch(id: string): Promise<void>;
	deleteAllMatches(): Promise<void>;

	cfgAll(): Promise<ConfigRow[]>;
	setCfg(key: string, value: string): Promise<void>;

	upsertUser(id: string, nick: string): Promise<void>;
	getPuuid(id: string): Promise<PuuidRow | null>;
	listUsers(): Promise<UserRow[]>;
	updatePuuid(id: string, puuid: string | null): Promise<void>;
	unlinkAll(): Promise<void>;

	sessionGet(token: string): Promise<SessionRow | null>;
	sessionInsert(token: string, userId: string, expiresAt: number): Promise<void>;
	sessionDelete(token: string): Promise<void>;
}
