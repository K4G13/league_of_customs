import { json } from '@sveltejs/kit';
import { jsonError, requireAdmin } from '#lib/server/guards.js';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async ({ cookies }) => {
	const auth = await requireAdmin(cookies);
	if ('error' in auth) return auth.error;

	try {
		await auth.db.unlinkAll();
		return json({});
	} catch (error) {
		return jsonError(error instanceof Error ? error.message : 'Błąd odpinania kont.', 400);
	}
};
