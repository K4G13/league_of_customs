import { json } from '@sveltejs/kit';
import { getConfig, getMemberList, getSessionUser } from '#lib/server/auth.js';
import { getDb } from '#lib/server/db/index.js';
import { listMatches } from '#lib/server/matches.js';
import { getSeriesManagementConfig } from '#lib/server/series-config.js';
import { jsonError } from '#lib/server/guards.js';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ cookies }) => {
	try {
		const db = await getDb();
		const user = await getSessionUser(db, cookies);
		let members: Awaited<ReturnType<typeof getMemberList>> = [];
		let memberError = '';

		if (user?.member) {
			try {
				members = await getMemberList(db);
			} catch (error) {
				memberError = error instanceof Error ? error.message : 'Nie udało się pobrać listy członków.';
			}
		}

		const matches = user?.member ? await listMatches(db) : [];
		const seriesConfig = user?.member
			? await getSeriesManagementConfig(db)
			: { currentSeriesId: null };
		const requiredRole = user && !user.member ? (await getConfig(db)).role || '' : '';

		return json({
			matches,
			user: user ?? {},
			members,
			memberError,
			requiredRole,
			currentSeriesId: seriesConfig.currentSeriesId,
		});
	} catch (error) {
		return jsonError(error instanceof Error ? error.message : 'Błąd ładowania aplikacji.', 400);
	}
};
