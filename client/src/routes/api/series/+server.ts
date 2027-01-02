import { json } from '@sveltejs/kit';
import { groupSessions } from '#lib/sessions.js';
import { listMatches, updateMatchSeries } from '#lib/server/matches.js';
import { getSeriesManagementConfig, saveSeriesManagementConfig } from '#lib/server/series-config.js';
import { jsonError, requireAdmin } from '#lib/server/guards.js';
import type { MatchSummary } from '#lib/types.js';
import type { RequestHandler } from './$types';

function findSeries(matches: readonly MatchSummary[], seriesId: string) {
	return groupSessions(matches.filter((match) => !match.excluded)).find(
		(session) => session.key === seriesId,
	);
}

function validMatchIds(value: unknown): value is string[] {
	return (
		Array.isArray(value) &&
		value.length > 0 &&
		value.length <= 200 &&
		value.every((id) => typeof id === 'string' && id.length > 0)
	);
}

export const POST: RequestHandler = async ({ request, cookies }) => {
	const auth = await requireAdmin(cookies);
	if ('error' in auth) return auth.error;

	try {
		const body = (await request.json()) as {
			action?: unknown;
			seriesId?: unknown;
			name?: unknown;
			matchIds?: unknown;
			targetSeriesId?: unknown;
			beforeMatchId?: unknown;
		};
		const matches = await listMatches(auth.db);
		let config = await getSeriesManagementConfig(auth.db);

		if (body.action === 'set-current') {
			if (body.seriesId !== null && typeof body.seriesId !== 'string') {
				return jsonError('Wybierz prawidłową serię.', 400);
			}
			const seriesId = body.seriesId as string | null;
			if (seriesId !== null && !findSeries(matches, seriesId)) {
				return jsonError('Wybrana seria już nie istnieje.', 409);
			}
			config = { currentSeriesId: seriesId };
			await saveSeriesManagementConfig(auth.db, config);
		} else if (body.action === 'rename') {
			if (
				typeof body.seriesId !== 'string' ||
				typeof body.name !== 'string' ||
				body.name.trim().length > 60
			) {
				return jsonError('Nazwa serii może mieć maksymalnie 60 znaków.', 400);
			}
			const series = findSeries(matches, body.seriesId);
			if (!series) return jsonError('Wybrana seria już nie istnieje.', 409);
			const name = body.name.trim() || null;

			for (const match of series.squads.flatMap((squad) => squad.matches)) {
				await updateMatchSeries(auth.db, match.id, series.key, name);
			}
		} else if (body.action === 'move-matches') {
			if (
				!validMatchIds(body.matchIds) ||
				(body.targetSeriesId !== null && typeof body.targetSeriesId !== 'string')
			) {
				return jsonError('Wybierz mecze i prawidłową serię docelową.', 400);
			}

			const selectedIds = new Set(body.matchIds);
			if (selectedIds.size !== body.matchIds.length) {
				return jsonError('Lista meczów zawiera duplikaty.', 400);
			}
			const activeMatches = matches.filter((match) => !match.excluded);
			if (body.matchIds.some((id) => !activeMatches.some((match) => match.id === id))) {
				return jsonError('Niektóre wybrane mecze już nie istnieją.', 409);
			}

			const targetId = body.targetSeriesId as string | null;
			const targetSeries = targetId ? findSeries(matches, targetId) : null;
			if (targetId && !targetSeries) {
				return jsonError('Seria docelowa już nie istnieje.', 409);
			}
			const targetMatches = targetSeries
				? targetSeries.squads.flatMap((squad) => squad.matches)
				: [];
			for (const match of [...targetMatches, ...activeMatches.filter((entry) => selectedIds.has(entry.id))]) {
				await updateMatchSeries(
					auth.db,
					match.id,
					targetSeries?.key ?? null,
					targetSeries?.name ?? null,
				);
			}
			if (
				config.currentSeriesId &&
				!findSeries(await listMatches(auth.db), config.currentSeriesId)
			) {
				config = { currentSeriesId: targetSeries?.key ?? null };
				await saveSeriesManagementConfig(auth.db, config);
			}
		} else if (body.action === 'split') {
			if (typeof body.seriesId !== 'string' || typeof body.beforeMatchId !== 'string') {
				return jsonError('Wybierz serię i mecz, przed którym utworzyć nową serię.', 400);
			}
			const source = findSeries(matches, body.seriesId);
			if (!source) return jsonError('Wybrana seria już nie istnieje.', 409);

			const sourceMatches = source.squads
				.flatMap((squad) => squad.matches)
				.sort((a, b) => (a.date ?? 0) - (b.date ?? 0));
			const splitIndex = sourceMatches.findIndex((match) => match.id === body.beforeMatchId);
			if (splitIndex < 0) return jsonError('Wybrany mecz nie należy do tej serii.', 400);

			const firstPart = sourceMatches.slice(0, splitIndex);
			const secondPart = sourceMatches.slice(splitIndex);
			const newSeriesId = `manual:${crypto.randomUUID()}`;
			const newName =
				typeof body.name === 'string' && body.name.trim()
					? body.name.trim().slice(0, 60)
					: null;

			for (const match of firstPart) {
				await updateMatchSeries(auth.db, match.id, source.key, source.name);
			}
			for (const match of secondPart) {
				await updateMatchSeries(
					auth.db,
					match.id,
					newSeriesId,
					newName ?? new Date(match.date ?? 0).toLocaleDateString('pl-PL'),
				);
			}

			if (config.currentSeriesId === source.key) {
				config = { currentSeriesId: newSeriesId };
				await saveSeriesManagementConfig(auth.db, config);
			}
		} else {
			return jsonError('Nieprawidłowa operacja edycji serii.', 400);
		}

		return json({
			config,
			matches: await listMatches(auth.db),
		});
	} catch (error) {
		return jsonError(error instanceof Error ? error.message : 'Nie udało się zapisać serii.', 500);
	}
};
