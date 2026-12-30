import { defineEnvVars } from '@sveltejs/kit/env';
import { normalizePlausibleScriptUrl } from './lib/plausible.js';

export const variables = defineEnvVars({
	PLAUSIBLE_SCRIPT_URL: {
		public: true,
		static: true,
		description:
			'Optional Plausible per-site script URL, e.g. https://plausible.io/js/pa-XXXXX.js (or a proxied root-relative path). Leave empty/unset to disable analytics.',
		schema: (value) => normalizePlausibleScriptUrl(value)
	}
});
