import { afterEach, describe, expect, it, vi } from 'vitest';
import { ClickHouseError, clickhouseQuery, toNumber, toText } from './clickhouse';

afterEach(() => {
	vi.unstubAllGlobals();
	vi.restoreAllMocks();
});

function jsonResponse(body: unknown, status = 200): Response {
	return new Response(JSON.stringify(body), {
		status,
		headers: { 'Content-Type': 'application/json' }
	});
}

function inputUrl(input: URL | RequestInfo): URL {
	if (input instanceof URL) return input;
	if (typeof input === 'string') return new URL(input);
	return new URL(input.url);
}

describe('clickhouseQuery', () => {
	it('sends bound params and parses rows', async () => {
		const calls: { url: URL; init: RequestInit | undefined }[] = [];
		vi.stubGlobal('fetch', (input: URL | RequestInfo, init?: RequestInit) => {
			calls.push({ url: inputUrl(input), init });
			return Promise.resolve(jsonResponse({ data: [{ project: 'requests', downloads: '42' }] }));
		});

		const rows = await clickhouseQuery('SELECT {p:String} AS project', { p: 'requests' });
		expect(rows).toEqual([{ project: 'requests', downloads: '42' }]);
		expect(calls).toHaveLength(1);
		expect(calls[0].url.searchParams.get('default_format')).toBe('JSON');
		expect(calls[0].url.searchParams.get('param_p')).toBe('requests');
		expect(calls[0].init?.method).toBe('POST');
		expect(calls[0].init?.body).toBe('SELECT {p:String} AS project');
		const headers = calls[0].init?.headers as Record<string, string>;
		expect(headers.Authorization).toBe('Basic ZGVtbzo=');
	});

	it('turns result-limit exceptions into friendly errors', async () => {
		vi.stubGlobal('fetch', () =>
			Promise.resolve(
				jsonResponse({
					exception: 'Code: 396. DB::Exception: Limit for result exceeded (TOO_MANY_ROWS_OR_BYTES)'
				})
			)
		);
		await expect(clickhouseQuery('SELECT 1')).rejects.toThrow(ClickHouseError);
		await expect(clickhouseQuery('SELECT 1')).rejects.toThrow(/more rows than ClickHouse/);
	});

	it('reports network failures without leaking low-level errors', async () => {
		vi.stubGlobal('fetch', () => Promise.reject(new TypeError('Failed to fetch')));
		await expect(clickhouseQuery('SELECT 1')).rejects.toThrow(/Could not reach ClickHouse/);
	});

	it('rethrows caller aborts', async () => {
		const controller = new AbortController();
		vi.stubGlobal('fetch', (_input: URL | RequestInfo, init?: RequestInit) => {
			return new Promise((_resolve, reject) => {
				const rejectAbort = () => {
					const reason: unknown = init?.signal?.reason;
					reject(reason instanceof Error ? reason : new DOMException('Aborted', 'AbortError'));
				};
				if (init?.signal?.aborted) {
					rejectAbort();
					return;
				}
				init?.signal?.addEventListener('abort', rejectAbort);
			});
		});
		const promise = clickhouseQuery('SELECT 1', {}, { signal: controller.signal });
		controller.abort(new DOMException('stop', 'AbortError'));
		await expect(promise).rejects.toThrow();
	});

	it('limits concurrent requests to the shared endpoint', async () => {
		let active = 0;
		let peak = 0;
		const resolvers: (() => void)[] = [];
		const flush = () => new Promise<void>((resolve) => setTimeout(resolve, 0));
		vi.stubGlobal('fetch', async () => {
			active += 1;
			peak = Math.max(peak, active);
			await new Promise<void>((resolve) => resolvers.push(resolve));
			active -= 1;
			return jsonResponse({ data: [] });
		});

		const requests = [
			clickhouseQuery('SELECT 1'),
			clickhouseQuery('SELECT 2'),
			clickhouseQuery('SELECT 3'),
			clickhouseQuery('SELECT 4'),
			clickhouseQuery('SELECT 5')
		];

		await flush();
		expect(peak).toBeLessThanOrEqual(3);
		expect(resolvers).toHaveLength(3);

		let completed = 0;
		while (completed < requests.length) {
			const next = resolvers.shift();
			if (!next) {
				await flush();
				continue;
			}
			next();
			completed += 1;
			await flush();
		}
		await Promise.all(requests);
		expect(peak).toBe(3);
	});
});

describe('value coercion helpers', () => {
	it('converts numeric strings and rejects junk', () => {
		expect(toNumber('123')).toBe(123);
		expect(toNumber(4.5)).toBe(4.5);
		expect(toNumber('abc')).toBe(0);
		expect(toNumber(null)).toBe(0);
	});

	it('converts text values', () => {
		expect(toText('x')).toBe('x');
		expect(toText(null)).toBe('');
		expect(toText(12)).toBe('12');
	});
});
