import { json } from '@sveltejs/kit';
import { jsonError, requireAdmin } from '#lib/server/guards.js';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async ({ request, cookies }) => {
	const auth = await requireAdmin(cookies);
	if ('error' in auth) return auth.error;

	try {
		const body = (await request.json()) as { memberId?: unknown };
		if (body.memberId !== undefined) {
			if (typeof body.memberId !== 'string' || !body.memberId.trim()) {
				return jsonError('Wybierz prawidłowe konto Discord.', 400);
			}
			const member = await auth.db.getPuuid(body.memberId);
			if (!member) return jsonError('Nie znaleziono użytkownika.', 404);
			await auth.db.updatePuuid(body.memberId, null);
			return json({ memberId: body.memberId });
		}

		await auth.db.unlinkAll();
		return json({});
	} catch (error) {
		return jsonError(error instanceof Error ? error.message : 'Błąd odpinania kont.', 400);
	}
};
