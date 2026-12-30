import { redirect } from '@sveltejs/kit';
import { clearSession } from '#lib/server/auth.js';
import { getDb } from '#lib/server/db/index.js';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ cookies }) => {
	const db = await getDb();
	await clearSession(db, cookies);
	redirect(302, '/');
};
