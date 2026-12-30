import { json } from '@sveltejs/kit';
import { getMemberList } from '#lib/server/auth.js';
import { jsonError, requireMember } from '#lib/server/guards.js';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ cookies }) => {
	const auth = await requireMember(cookies);
	if ('error' in auth) return auth.error;

	try {
		return json(await getMemberList(auth.db));
	} catch (error) {
		return jsonError(
			error instanceof Error ? error.message : 'Nie udało się pobrać listy członków.',
			400,
		);
	}
};
