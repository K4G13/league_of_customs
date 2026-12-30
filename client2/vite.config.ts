import { existsSync } from 'node:fs';
import path from 'node:path';
import adapter from '@sveltejs/adapter-vercel';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vite';

const rootEnv = path.resolve(import.meta.dirname, '..', '.env');
if (existsSync(rootEnv) && typeof process.loadEnvFile === 'function') {
	process.loadEnvFile(rootEnv);
}

export default defineConfig({
	plugins: [
		sveltekit({
			adapter: adapter(),
		}),
	],
	server: {
		port: 3000,
		strictPort: true,
	},
});
