import { json } from '@sveltejs/kit';
import { getSessionUser } from '#lib/server/auth.js';
import { getDb } from '#lib/server/db/index.js';
import { jsonError } from '#lib/server/guards.js';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ cookies }) => {
	try {
		const db = await getDb();
		const user = await getSessionUser(db, cookies);
		return json(user ?? {});
	} catch (error) {
		return jsonError(error instanceof Error ? error.message : 'Błąd sprawdzania sesji.', 400);
	}
};
