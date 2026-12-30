import type { ChampionInfo, RuneInfo } from '#lib/types.js';

interface RuneTreeRaw extends RuneInfo {
	slots: { runes: RuneInfo[] }[];
}

export const championState = $state<{
	version: string;
	byId: Record<number, ChampionInfo>;
	runesById: Record<number, RuneInfo>;
	error: string;
}>({
	version: '',
	byId: {},
	runesById: {},
	error: '',
});

let loadPromise: Promise<void> | null = null;

export function loadChampionData(): Promise<void> {
	if (loadPromise) return loadPromise;

	loadPromise = (async () => {
		try {
			const versionsRes = await fetch('https://ddragon.leagueoflegends.com/api/versions.json');
			if (!versionsRes.ok) {
				throw new Error(`HTTP ${versionsRes.status}`);
			}
			const versions = (await versionsRes.json()) as string[];
			const version = versions[0] ?? '';
			if (!version) {
				throw new Error('Brak wersji danych Data Dragon.');
			}

			const [championsRes, runesRes] = await Promise.all([
				fetch(`https://ddragon.leagueoflegends.com/cdn/${version}/data/pl_PL/champion.json`),
				fetch(`https://ddragon.leagueoflegends.com/cdn/${version}/data/pl_PL/runesReforged.json`),
			]);

			if (!championsRes.ok) {
				throw new Error(`HTTP ${championsRes.status} (championy)`);
			}

			const payload = (await championsRes.json()) as { data: Record<string, ChampionInfo> };
			const byId: Record<number, ChampionInfo> = {};
			for (const champion of Object.values(payload.data)) {
				byId[Number(champion.key)] = champion;
			}

			const runesById: Record<number, RuneInfo> = {};
			if (runesRes.ok) {
				const runeTrees = (await runesRes.json()) as RuneTreeRaw[];
				for (const tree of runeTrees) {
					runesById[tree.id] = { id: tree.id, name: tree.name, icon: tree.icon };
					for (const slot of tree.slots) {
						for (const rune of slot.runes) {
							runesById[rune.id] = { id: rune.id, name: rune.name, icon: rune.icon };
						}
					}
				}
			}

			championState.version = version;
			championState.byId = byId;
			championState.runesById = runesById;
			championState.error = '';
		} catch (error) {
			championState.error =
				error instanceof Error ? error.message : 'Nie udało się pobrać danych League of Legends.';
		}
	})();

	return loadPromise;
}

export function getChampionName(championId: number): string {
	return championState.byId[championId]?.name ?? `Champion ${championId}`;
}

export function getRuneInfo(runeId?: number | null): RuneInfo | null {
	if (!runeId) return null;
	return championState.runesById[runeId] ?? null;
}

export function getRuneName(runeId: number): string {
	return championState.runesById[runeId]?.name ?? `Runa ${runeId}`;
}
