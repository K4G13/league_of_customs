import { neon } from '@neondatabase/serverless';
import type {
	ConfigRow,
	Database,
	MatchRow,
	PuuidRow,
	SessionRow,
	UserRow,
} from './types.js';

export function createNeonDb(databaseUrl: string): Database {
	const sql = neon(databaseUrl);

	return {
		async allMatches() {
			return (await sql`SELECT id, data, squad FROM m`) as MatchRow[];
		},
		async oldMatch(id) {
			const rows = (await sql`SELECT data FROM m WHERE id=${id}`) as { data: string }[];
			return rows[0] ?? null;
		},
		async saveMatch(id, data) {
			await sql`
				INSERT INTO m(id, data) VALUES(${id}, ${data})
				ON CONFLICT (id) DO UPDATE SET data=EXCLUDED.data
			`;
		},
		async updateSquad(id, squad) {
			await sql`UPDATE m SET squad=${squad} WHERE id=${id}`;
		},
		async deleteMatch(id) {
			await sql`DELETE FROM m WHERE id=${id}`;
		},
		async deleteAllMatches() {
			await sql`DELETE FROM m`;
		},
		async cfgAll() {
			return (await sql`SELECT k, v FROM cfg`) as ConfigRow[];
		},
		async setCfg(key, value) {
			await sql`
				INSERT INTO cfg(k, v) VALUES(${key}, ${value})
				ON CONFLICT(k) DO UPDATE SET v=EXCLUDED.v
			`;
		},
		async upsertUser(id, nick) {
			await sql`
				INSERT INTO users(id, nick) VALUES(${id}, ${nick})
				ON CONFLICT(id) DO UPDATE SET nick=EXCLUDED.nick
			`;
		},
		async getPuuid(id) {
			const rows = (await sql`SELECT puuid FROM users WHERE id=${id}`) as PuuidRow[];
			return rows[0] ?? null;
		},
		async listUsers() {
			return (await sql`SELECT id, nick, puuid FROM users`) as UserRow[];
		},
		async updatePuuid(id, puuid) {
			await sql`UPDATE users SET puuid=${puuid} WHERE id=${id}`;
		},
		async unlinkAll() {
			await sql`UPDATE users SET puuid=NULL`;
		},
		async sessionGet(token) {
			const rows = (await sql`
				SELECT id FROM sess WHERE token=${token} AND exp>${Date.now()}
			`) as SessionRow[];
			return rows[0] ?? null;
		},
		async sessionInsert(token, userId, expiresAt) {
			await sql`INSERT INTO sess(token, id, exp) VALUES(${token}, ${userId}, ${expiresAt})`;
		},
		async sessionDelete(token) {
			await sql`DELETE FROM sess WHERE token=${token}`;
		},
	};
}
