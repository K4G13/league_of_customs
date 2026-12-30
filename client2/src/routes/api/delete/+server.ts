import { json } from '@sveltejs/kit';
import { jsonError, requireAdmin } from '#lib/server/guards.js';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async ({ request, cookies }) => {
	const auth = await requireAdmin(cookies);
	if ('error' in auth) return auth.error;

	try {
		const body = (await request.json()) as { all?: boolean; id?: string | number };
		if (body.all === true) {
			await auth.db.deleteAllMatches();
		} else if (body.id) {
			await auth.db.deleteMatch(String(body.id));
		} else {
			return jsonError('Nie wskazano meczu.', 400);
		}
		return json({});
	} catch (error) {
		return jsonError(error instanceof Error ? error.message : 'Błąd usuwania meczu.', 400);
	}
};
