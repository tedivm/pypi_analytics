import { defineConfig } from '@playwright/test';

export default defineConfig({
	webServer: {
		command:
			'node_modules/.bin/vite build && node_modules/.bin/vite preview --host 127.0.0.1 --port 4173 --strictPort',
		url: 'http://127.0.0.1:4173',
		reuseExistingServer: false,
		timeout: 120_000
	},
	use: {
		baseURL: 'http://127.0.0.1:4173',
		trace: 'retain-on-failure'
	},
	testMatch: '**/*.e2e.{ts,js}'
});
