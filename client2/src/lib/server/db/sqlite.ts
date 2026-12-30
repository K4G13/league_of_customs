import { DatabaseSync } from 'node:sqlite';
import type {
	ConfigRow,
	Database,
	MatchRow,
	PuuidRow,
	SessionRow,
	UserRow,
} from './types.js';

export function createSqliteDb(file: string): Database {
	const db = new DatabaseSync(file);
	db.exec(`
		CREATE TABLE IF NOT EXISTS m(id TEXT PRIMARY KEY, data TEXT, squad TEXT);
		CREATE TABLE IF NOT EXISTS cfg(k TEXT PRIMARY KEY, v TEXT);
		CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY, nick TEXT, puuid TEXT UNIQUE);
		CREATE TABLE IF NOT EXISTS sess(token TEXT PRIMARY KEY, id TEXT, exp INTEGER);
	`);

	return {
		async allMatches() {
			return db.prepare('SELECT id, data, squad FROM m').all() as unknown as MatchRow[];
		},
		async oldMatch(id) {
			const row = db.prepare('SELECT data FROM m WHERE id=?').get(id) as
				| { data: string }
				| undefined;
			return row ?? null;
		},
		async saveMatch(id, data) {
			db.prepare(
				'INSERT INTO m(id,data) VALUES(?,?) ON CONFLICT(id) DO UPDATE SET data=excluded.data',
			).run(id, data);
		},
		async updateSquad(id, squad) {
			db.prepare('UPDATE m SET squad=? WHERE id=?').run(squad, id);
		},
		async deleteMatch(id) {
			db.prepare('DELETE FROM m WHERE id=?').run(id);
		},
		async deleteAllMatches() {
			db.exec('DELETE FROM m');
		},
		async cfgAll() {
			return db.prepare('SELECT k, v FROM cfg').all() as unknown as ConfigRow[];
		},
		async setCfg(key, value) {
			db.prepare('INSERT INTO cfg VALUES(?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v').run(
				key,
				value,
			);
		},
		async upsertUser(id, nick) {
			db.prepare(
				'INSERT INTO users(id,nick) VALUES(?,?) ON CONFLICT(id) DO UPDATE SET nick=excluded.nick',
			).run(id, nick);
		},
		async getPuuid(id) {
			const row = db.prepare('SELECT puuid FROM users WHERE id=?').get(id) as PuuidRow | undefined;
			return row ?? null;
		},
		async listUsers() {
			return db.prepare('SELECT id, nick, puuid FROM users').all() as unknown as UserRow[];
		},
		async updatePuuid(id, puuid) {
			db.prepare('UPDATE users SET puuid=? WHERE id=?').run(puuid, id);
		},
		async unlinkAll() {
			db.exec('UPDATE users SET puuid=NULL');
		},
		async sessionGet(token) {
			const row = db
				.prepare('SELECT id FROM sess WHERE token=? AND exp>?')
				.get(token, Date.now()) as SessionRow | undefined;
			return row ?? null;
		},
		async sessionInsert(token, userId, expiresAt) {
			db.prepare('INSERT INTO sess VALUES(?,?,?)').run(token, userId, expiresAt);
		},
		async sessionDelete(token) {
			db.prepare('DELETE FROM sess WHERE token=?').run(token);
		},
	};
}
