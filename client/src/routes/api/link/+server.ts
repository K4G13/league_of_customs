import { json } from '@sveltejs/kit';
import { jsonError, requireMember } from '#lib/server/guards.js';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async ({ request, cookies }) => {
	const auth = await requireMember(cookies);
	if ('error' in auth) return auth.error;

	try {
		const body = (await request.json()) as { puuid?: string | null };
		if (!auth.user.id) {
			return jsonError('Brak sesji użytkownika.', 401);
		}
		try {
			await auth.db.updatePuuid(auth.user.id, body.puuid || null);
		} catch {
			return jsonError('To konto LoL ma już ktoś inny.', 400);
		}
		return json({});
	} catch (error) {
		return jsonError(error instanceof Error ? error.message : 'Błąd łączenia konta.', 400);
	}
};
