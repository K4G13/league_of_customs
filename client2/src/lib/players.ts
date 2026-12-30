import type { MatchSummary } from '#lib/types.js';

export interface UniquePlayer {
	key: string;
	name: string;
	avatar: number | null;
	games: number;
}

const collator = new Intl.Collator('pl-PL', { sensitivity: 'base' });

export function collectUniquePlayers(matches: readonly MatchSummary[]): UniquePlayer[] {
	const byKey = new Map<string, UniquePlayer>();
	const chronological = [...matches].sort((a, b) => (a.date ?? 0) - (b.date ?? 0));

	for (const match of chronological) {
		for (const player of match.players ?? []) {
			const key = player.key || player.name;
			const existing = byKey.get(key);
			if (existing) {
				existing.name = player.name;
				existing.avatar = player.avatar ?? existing.avatar;
				existing.games += 1;
			} else {
				byKey.set(key, {
					key,
					name: player.name,
					avatar: player.avatar ?? null,
					games: 1,
				});
			}
		}
	}

	return [...byKey.values()].sort((a, b) => collator.compare(a.name, b.name));
}
