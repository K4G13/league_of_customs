import { json, type Cookies } from '@sveltejs/kit';
import type { User } from '#lib/types.js';
import { getSessionUser } from './auth.js';
import { getDb } from './db/index.js';
import type { Database } from './db/types.js';

export function jsonError(message: string, status = 400): Response {
	return json({ error: message }, { status });
}

export async function requireMember(
	cookies: Cookies,
): Promise<{ db: Database; user: User } | { error: Response }> {
	const db = await getDb();
	const user = await getSessionUser(db, cookies);
	if (!user?.member) {
		return { error: jsonError('Zaloguj się przez Discorda (wymagana rola).', 401) };
	}
	return { db, user };
}

export async function requireAdmin(
	cookies: Cookies,
): Promise<{ db: Database; user: User } | { error: Response }> {
	const result = await requireMember(cookies);
	if ('error' in result) return result;
	if (!result.user.admin) {
		return { error: jsonError('Tylko administrator.', 403) };
	}
	return result;
}
