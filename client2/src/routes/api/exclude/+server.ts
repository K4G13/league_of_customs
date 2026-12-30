import { json } from '@sveltejs/kit';
import { jsonError, requireAdmin } from '#lib/server/guards.js';
import { setMatchExcluded } from '#lib/server/matches.js';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async ({ request, cookies }) => {
	const auth = await requireAdmin(cookies);
	if ('error' in auth) return auth.error;

	try {
		const body = (await request.json()) as { id?: string | number; excluded?: boolean };
		if (!body.id) {
			return jsonError('Nie wskazano meczu.', 400);
		}
		const updated = await setMatchExcluded(auth.db, String(body.id), Boolean(body.excluded));
		if (!updated) {
			return jsonError('Nie znaleziono meczu w bazie danych.', 404);
		}
		return json({ id: String(body.id), excluded: Boolean(body.excluded) });
	} catch (error) {
		return jsonError(
			error instanceof Error ? error.message : 'Nie udało się zaktualizować meczu.',
			400,
		);
	}
};
