import { json } from '@sveltejs/kit';
import { listMatches, saveNormalizedMatch } from '#lib/server/matches.js';
import { jsonError, requireMember } from '#lib/server/guards.js';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ cookies }) => {
	const auth = await requireMember(cookies);
	if ('error' in auth) return auth.error;

	try {
		return json(await listMatches(auth.db));
	} catch (error) {
		return jsonError(error instanceof Error ? error.message : 'Błąd pobierania meczów.', 400);
	}
};

export const POST: RequestHandler = async ({ request, cookies }) => {
	const auth = await requireMember(cookies);
	if ('error' in auth) return auth.error;

	try {
		const raw = await request.json();
		return json(await saveNormalizedMatch(auth.db, raw));
	} catch (error) {
		return jsonError(error instanceof Error ? error.message : 'Błąd zapisywania meczu.', 400);
	}
};
