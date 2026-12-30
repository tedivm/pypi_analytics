import { createAbortError, withTimeoutSignal } from './abort';
import { CLICKHOUSE_ENDPOINT, MAX_CONCURRENT_CLICKHOUSE } from './constants';

export type ClickHouseRow = Record<string, string | number | null>;

/** Public read-only demo credentials for the ClickPy dataset. */
const CLICKHOUSE_AUTH = 'Basic ZGVtbzo=';

export class ClickHouseError extends Error {
	readonly status: number | undefined;
	readonly detail: string | undefined;

	constructor(
		message: string,
		options: { status?: number; detail?: string; cause?: unknown } = {}
	) {
		super(message, { cause: options.cause });
		this.name = 'ClickHouseError';
		this.status = options.status;
		this.detail = options.detail;
	}
}

interface Waiter {
	grant: () => void;
	cleanup: () => void;
}

let activeRequests = 0;
const queue: Waiter[] = [];

function pumpQueue(): void {
	while (activeRequests < MAX_CONCURRENT_CLICKHOUSE && queue.length > 0) {
		const waiter = queue.shift();
		if (!waiter) break;
		activeRequests += 1;
		waiter.cleanup();
		waiter.grant();
	}
}

function acquireSlot(signal?: AbortSignal): Promise<() => void> {
	return new Promise((resolve, reject) => {
		if (signal?.aborted) {
			reject(createAbortError());
			return;
		}

		const makeRelease = () => {
			let released = false;
			return () => {
				if (released) return;
				released = true;
				activeRequests = Math.max(0, activeRequests - 1);
				pumpQueue();
			};
		};

		if (activeRequests < MAX_CONCURRENT_CLICKHOUSE) {
			activeRequests += 1;
			resolve(makeRelease());
			return;
		}

		const onAbort = () => {
			const index = queue.indexOf(waiter);
			if (index >= 0) queue.splice(index, 1);
			reject(createAbortError());
		};

		const waiter: Waiter = {
			grant: () => resolve(makeRelease()),
			cleanup: () => {
				signal?.removeEventListener('abort', onAbort);
			}
		};

		queue.push(waiter);
		signal?.addEventListener('abort', onAbort, { once: true });
	});
}

function toFriendlyHttpMessage(exception: string | undefined, status: number): string {
	if (exception) {
		if (exception.includes('TOO_MANY_ROWS')) {
			return "That query returned more rows than ClickHouse's public demo allows. Try a shorter range or a coarser granularity.";
		}
		if (exception.includes('TIMEOUT_EXCEEDED')) {
			return 'ClickHouse timed out on that query. Try a shorter range or a coarser granularity.';
		}
		if (exception.includes('UNKNOWN_TABLE') || exception.includes('UNKNOWN_DATABASE')) {
			return 'The ClickHouse ClickPy dataset schema looks different than expected. It may have changed.';
		}
	}
	return `ClickHouse returned an error (HTTP ${status}).`;
}

/**
 * Run a read-only SQL query against the public ClickPy ClickHouse endpoint.
 * Values are bound with ClickHouse HTTP parameters; SQL is never built from raw user input.
 */
export async function clickhouseQuery(
	sql: string,
	params: Record<string, string> = {},
	options: { signal?: AbortSignal; timeoutMs?: number } = {}
): Promise<ClickHouseRow[]> {
	const url = new URL(CLICKHOUSE_ENDPOINT);
	url.searchParams.set('default_format', 'JSON');
	for (const [key, value] of Object.entries(params)) {
		url.searchParams.set(`param_${key}`, value);
	}

	const release = await acquireSlot(options.signal);
	const timeout = withTimeoutSignal(options.signal, options.timeoutMs ?? 30_000);

	try {
		let response: Response;
		try {
			response = await fetch(url, {
				method: 'POST',
				headers: {
					Authorization: CLICKHOUSE_AUTH,
					'Content-Type': 'text/plain; charset=utf-8'
				},
				body: sql,
				signal: timeout.signal
			});
		} catch (error) {
			if (options.signal?.aborted) {
				throw options.signal.reason instanceof Error ? options.signal.reason : createAbortError();
			}
			if (timeout.timedOut()) {
				throw new ClickHouseError(
					'The request to ClickHouse timed out. Please try again in a moment.',
					{ cause: error }
				);
			}
			throw new ClickHouseError(
				"Could not reach ClickHouse's public ClickPy endpoint. It may be temporarily unavailable.",
				{ cause: error }
			);
		}

		const text = await response.text();
		let payload: unknown;
		try {
			payload = JSON.parse(text);
		} catch (error) {
			if (options.signal?.aborted) {
				throw options.signal.reason instanceof Error ? options.signal.reason : createAbortError();
			}
			throw new ClickHouseError(
				response.ok
					? 'ClickHouse returned a response that could not be read.'
					: `ClickHouse returned an error (HTTP ${response.status}).`,
				{ status: response.status, cause: error }
			);
		}

		const record = payload as { data?: unknown; exception?: unknown };
		const exception = typeof record.exception === 'string' ? record.exception : undefined;

		if (exception || !response.ok) {
			throw new ClickHouseError(toFriendlyHttpMessage(exception, response.status), {
				status: response.status,
				detail: exception
			});
		}
		if (!Array.isArray(record.data)) {
			throw new ClickHouseError('ClickHouse returned an unexpected response shape.');
		}
		return record.data as ClickHouseRow[];
	} finally {
		timeout.cleanup();
		release();
	}
}

/** Convert ClickHouse Int64/UInt64 string values to finite numbers. */
export function toNumber(value: unknown): number {
	if (typeof value === 'number') return Number.isFinite(value) ? value : 0;
	if (typeof value === 'string') {
		const parsed = Number(value);
		return Number.isFinite(parsed) ? parsed : 0;
	}
	return 0;
}

export function toText(value: unknown): string {
	if (typeof value === 'string') return value;
	if (typeof value === 'number' || typeof value === 'bigint' || typeof value === 'boolean') {
		return String(value);
	}
	return '';
}
