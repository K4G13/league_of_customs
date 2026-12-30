import path from 'node:path';
import type { Database } from './types.js';

let dbPromise: Promise<Database> | null = null;

export function getDb(): Promise<Database> {
	if (!dbPromise) {
		dbPromise = (async () => {
			if (process.env.DATABASE_URL) {
				const { createNeonDb } = await import('./neon.js');
				return createNeonDb(process.env.DATABASE_URL);
			}

			const { createSqliteDb } = await import('./sqlite.js');
			const file = process.env.DB || path.resolve('..', 'mecze.db');
			return createSqliteDb(file);
		})();
	}

	return dbPromise;
}
