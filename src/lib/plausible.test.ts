import { describe, expect, it } from 'vitest';
import { PLAUSIBLE_QUEUE_SNIPPET, normalizePlausibleScriptUrl } from './plausible';

describe('Plausible configuration', () => {
	it('is disabled when the script URL is empty', () => {
		expect(normalizePlausibleScriptUrl(undefined)).toBe('');
		expect(normalizePlausibleScriptUrl(null)).toBe('');
		expect(normalizePlausibleScriptUrl('   ')).toBe('');
	});

	it('accepts per-site, absolute, and root-relative URLs', () => {
		expect(normalizePlausibleScriptUrl(' https://plausible.io/js/pa-AbC123.js ')).toBe(
			'https://plausible.io/js/pa-AbC123.js'
		);
		expect(normalizePlausibleScriptUrl('http://localhost:8000/js/script.js')).toBe(
			'http://localhost:8000/js/script.js'
		);
		expect(normalizePlausibleScriptUrl('/js/plausible.js')).toBe('/js/plausible.js');
	});

	it('rejects unsafe or malformed URLs', () => {
		expect(() => normalizePlausibleScriptUrl('javascript:alert(1)')).toThrow();
		expect(() => normalizePlausibleScriptUrl('data:text/javascript,alert(1)')).toThrow();
		expect(() => normalizePlausibleScriptUrl('//evil.example/script.js')).toThrow();
		expect(() => normalizePlausibleScriptUrl('not a url')).toThrow();
	});

	it('uses the current Plausible queue snippet', () => {
		expect(PLAUSIBLE_QUEUE_SNIPPET).toContain('plausible.init()');
		expect(PLAUSIBLE_QUEUE_SNIPPET).toContain('plausible.q=plausible.q||[]');
	});
});
