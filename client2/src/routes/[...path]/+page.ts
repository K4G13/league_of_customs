import { error } from '@sveltejs/kit';

export function load() {
	error(404, 'Strona nie istnieje lub nie została jeszcze wdrożona.');
}
