import { redirect } from '@sveltejs/kit';
import { createOAuthRedirectUrl } from '#lib/server/auth.js';
import { jsonError } from '#lib/server/guards.js';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = ({ cookies }) => {
	let target: string;
	try {
		target = createOAuthRedirectUrl(cookies);
	} catch (error) {
		return jsonError(error instanceof Error ? error.message : 'Błąd logowania.', 500);
	}
	redirect(302, target, { external: true });
};
