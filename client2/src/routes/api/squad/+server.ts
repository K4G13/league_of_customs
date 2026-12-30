import { json } from '@sveltejs/kit';
import { jsonError, requireMember } from '#lib/server/guards.js';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async ({ request, cookies }) => {
	const auth = await requireMember(cookies);
	if ('error' in auth) return auth.error;

	try {
		const body = (await request.json()) as { id?: string | number; squad?: string | null };
		if (!body.id) {
			return jsonError('Nie wskazano meczu.', 400);
		}
		await auth.db.updateSquad(String(body.id), body.squad || null);
		return json({});
	} catch (error) {
		return jsonError(error instanceof Error ? error.message : 'Błąd zapisu squadu.', 400);
	}
};
