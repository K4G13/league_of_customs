import { redirect } from '@sveltejs/kit';
import { completeOAuthCallback } from '#lib/server/auth.js';
import { getDb } from '#lib/server/db/index.js';
import { jsonError } from '#lib/server/guards.js';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ url, cookies }) => {
	try {
		const db = await getDb();
		await completeOAuthCallback(db, url, cookies);
	} catch (error) {
		return jsonError(error instanceof Error ? error.message : 'Błąd autoryzacji Discord.', 400);
	}
	redirect(302, '/');
};
