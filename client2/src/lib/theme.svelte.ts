export type Theme = 'light' | 'dark';

const STORAGE_KEY = 'customy5v5.theme';

export const themeState = $state<{ current: Theme }>({
	current: 'light',
});

function applyTheme(theme: Theme) {
	themeState.current = theme;
	document.documentElement.classList.toggle('dark', theme === 'dark');
}

export function initTheme() {
	try {
		const saved = localStorage.getItem(STORAGE_KEY);
		if (saved === 'light' || saved === 'dark') {
			applyTheme(saved);
			return;
		}
	} catch {
		// localStorage niedostępne — używamy domyślnego motywu
	}

	const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
	applyTheme(prefersDark ? 'dark' : 'light');
}

export function setTheme(theme: Theme) {
	applyTheme(theme);
	try {
		localStorage.setItem(STORAGE_KEY, theme);
	} catch {
		// Ignorujemy błąd zapisu w trybie prywatnym / zablokowanym storage
	}
}

export function toggleTheme() {
	setTheme(themeState.current === 'dark' ? 'light' : 'dark');
}
