import type { PlayerDisplayMode } from '#lib/types.js';

const STORAGE_KEY = 'customy5v5.playerDisplayMode';
const VALID_MODES = new Set<PlayerDisplayMode>(['league', 'discord', 'both']);

export const preferencesState = $state<{
	playerDisplayMode: PlayerDisplayMode;
	error: string;
}>({
	playerDisplayMode: 'league',
	error: '',
});

export function initPreferences() {
	try {
		const saved = localStorage.getItem(STORAGE_KEY) as PlayerDisplayMode | null;
		if (saved && VALID_MODES.has(saved)) {
			preferencesState.playerDisplayMode = saved;
		}
	} catch (error) {
		preferencesState.error =
			error instanceof Error
				? `Nie udało się wczytać ustawień: ${error.message}`
				: 'Nie udało się wczytać ustawień.';
	}
}

export function setPlayerDisplayMode(mode: PlayerDisplayMode) {
	if (!VALID_MODES.has(mode)) {
		throw new Error('Nieprawidłowy tryb wyświetlania graczy.');
	}

	try {
		localStorage.setItem(STORAGE_KEY, mode);
		preferencesState.error = '';
	} catch (error) {
		preferencesState.error =
			error instanceof Error
				? `Nie udało się zapisać ustawienia: ${error.message}`
				: 'Nie udało się zapisać ustawienia.';
		throw new Error(preferencesState.error);
	}

	preferencesState.playerDisplayMode = mode;
}
