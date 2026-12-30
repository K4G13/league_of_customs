import { json } from '@sveltejs/kit';
import { saveConfig } from '#lib/server/auth.js';
import { jsonError, requireAdmin } from '#lib/server/guards.js';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async ({ request, cookies }) => {
	const auth = await requireAdmin(cookies);
	if ('error' in auth) return auth.error;

	try {
		const body = (await request.json()) as { guild?: string; role?: string };
		const result = await saveConfig(auth.db, String(body.guild ?? ''), String(body.role ?? ''));
		return json(result);
	} catch (error) {
		return jsonError(
			error instanceof Error ? error.message : 'Błąd zapisu konfiguracji Discord.',
			400,
		);
	}
};
