/** Queue snippet from Plausible's current per-site tracking snippet. */
export const PLAUSIBLE_QUEUE_SNIPPET =
	'window.plausible=window.plausible||function(){(plausible.q=plausible.q||[]).push(arguments)},plausible.init=plausible.init||function(i){plausible.o=i||{}}; plausible.init()';

/**
 * Normalize the optional Plausible script URL. Empty/whitespace disables analytics.
 * Accepts the per-site https://plausible.io/js/pa-XXXXX.js URL (or a self-hosted/proxied
 * absolute URL) and root-relative same-origin script paths such as /js/script.js.
 */
export function normalizePlausibleScriptUrl(value: string | undefined | null): string {
	const trimmed = (value ?? '').trim();
	if (!trimmed) return '';

	if (trimmed.startsWith('/')) {
		if (trimmed.startsWith('//')) {
			throw new Error(
				'PLAUSIBLE_SCRIPT_URL must be a root-relative path on this site or an absolute http(s) URL.'
			);
		}
		return trimmed;
	}

	let parsed: URL;
	try {
		parsed = new URL(trimmed);
	} catch {
		throw new Error(
			'PLAUSIBLE_SCRIPT_URL must be an absolute http(s) URL or a root-relative path.'
		);
	}
	if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
		throw new Error('PLAUSIBLE_SCRIPT_URL must use http or https.');
	}
	return parsed.toString();
}

let injected = false;

/**
 * Inject Plausible's current snippet once per page load. Does nothing when the URL is empty,
 * so analytics stays fully disabled unless configured at build time.
 */
export function initPlausible(value: string): boolean {
	const scriptUrl = normalizePlausibleScriptUrl(value);
	if (!scriptUrl || injected || typeof document === 'undefined') return false;
	injected = true;

	const tracker = document.createElement('script');
	tracker.async = true;
	tracker.src = scriptUrl;
	tracker.dataset.plausible = 'tracker';

	const queue = document.createElement('script');
	queue.dataset.plausible = 'queue';
	queue.textContent = PLAUSIBLE_QUEUE_SNIPPET;

	document.head.append(tracker, queue);
	return true;
}
