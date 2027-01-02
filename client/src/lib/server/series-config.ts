import type { Database } from './db/types.js';

const SERIES_CONFIG_KEY = 'series:management';

export interface SeriesManagementConfig {
	currentSeriesId: string | null;
}

export const DEFAULT_SERIES_MANAGEMENT_CONFIG: SeriesManagementConfig = {
	currentSeriesId: null,
};

export async function getSeriesManagementConfig(db: Database): Promise<SeriesManagementConfig> {
	const row = (await db.cfgAll()).find((entry) => entry.k === SERIES_CONFIG_KEY);
	if (!row) return { ...DEFAULT_SERIES_MANAGEMENT_CONFIG };

	let parsed: unknown;
	try {
		parsed = JSON.parse(row.v);
	} catch {
		throw new Error('Zapisana konfiguracja serii ma nieprawidłowy format JSON.');
	}
	if (
		typeof parsed !== 'object' ||
		parsed === null
	) {
		throw new Error('Zapisana konfiguracja serii ma nieprawidłowy format.');
	}

	const currentSeriesId = (parsed as Record<string, unknown>).currentSeriesId;
	if (currentSeriesId !== null && typeof currentSeriesId !== 'string') {
		throw new Error('Zapisana konfiguracja serii ma nieprawidłowy format.');
	}

	return {
		currentSeriesId,
	};
}

export async function saveSeriesManagementConfig(
	db: Database,
	config: SeriesManagementConfig,
): Promise<void> {
	await db.setCfg(SERIES_CONFIG_KEY, JSON.stringify(config));
}
