import { openDB, type DBSchema, type IDBPDatabase } from 'idb';

interface CacheEntryRecord {
	cacheKey: string;
	id: string;
	kind: string;
	paramsHash: string;
	rowCount: number;
	fetchedAt: number;
	expiresAt: number;
	status: 'fresh' | 'stale' | 'error';
}

interface CachePayloadRecord {
	entryId: string;
	payload: unknown;
	byteSize: number;
}

interface CacheDbSchema extends DBSchema {
	entries: { key: string; value: CacheEntryRecord };
	payloads: { key: string; value: CachePayloadRecord };
}

const DB_NAME = 'pypi-analytics-cache';
const DB_VERSION = 1;

let dbPromise: Promise<IDBPDatabase<CacheDbSchema> | null> | null = null;

function getDb(): Promise<IDBPDatabase<CacheDbSchema> | null> {
	if (typeof indexedDB === 'undefined') return Promise.resolve(null);
	if (!dbPromise) {
		dbPromise = openDB<CacheDbSchema>(DB_NAME, DB_VERSION, {
			upgrade(db) {
				if (!db.objectStoreNames.contains('entries')) {
					db.createObjectStore('entries', { keyPath: 'cacheKey' });
				}
				if (!db.objectStoreNames.contains('payloads')) {
					db.createObjectStore('payloads', { keyPath: 'entryId' });
				}
			},
			blocking() {
				// Another tab is upgrading; close this handle so it can proceed.
				void dbPromise?.then((db) => db?.close());
				dbPromise = null;
			}
		}).catch(() => null);
	}
	return dbPromise;
}

function newId(): string {
	if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
		return crypto.randomUUID();
	}
	return `id-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

/** Deterministic cache key from a kind and a set of ordered key parts. */
export function buildCacheKey(kind: string, parts: Record<string, unknown>): string {
	const sorted = Object.keys(parts)
		.sort()
		.map((key) => [key, parts[key]]);
	return `v1:${kind}:${JSON.stringify(sorted)}`;
}

export async function getCached<T>(cacheKey: string): Promise<T | undefined> {
	try {
		const db = await getDb();
		if (!db) return undefined;
		const tx = db.transaction(['entries', 'payloads'], 'readonly');
		const entry = await tx.objectStore('entries').get(cacheKey);
		if (!entry) return undefined;
		if (entry.expiresAt <= Date.now()) return undefined;
		const payload = await tx.objectStore('payloads').get(entry.id);
		await tx.done;
		return payload?.payload as T | undefined;
	} catch {
		return undefined;
	}
}

export async function setCached<T>(
	cacheKey: string,
	kind: string,
	data: T,
	ttlMs: number
): Promise<void> {
	try {
		const db = await getDb();
		if (!db) return;
		const now = Date.now();
		const id = newId();
		const rowCount = Array.isArray(data) ? data.length : 1;
		const serialized = JSON.stringify(data);
		const entry: CacheEntryRecord = {
			cacheKey,
			id,
			kind,
			paramsHash: cacheKey,
			rowCount,
			fetchedAt: now,
			expiresAt: now + ttlMs,
			status: 'fresh'
		};
		const payload: CachePayloadRecord = {
			entryId: id,
			payload: data,
			byteSize: serialized ? serialized.length : 0
		};
		const tx = db.transaction(['entries', 'payloads'], 'readwrite');
		await Promise.all([
			tx.objectStore('entries').put(entry),
			tx.objectStore('payloads').put(payload)
		]);
		await tx.done;
	} catch {
		// Cache writes are best effort; queries still work without IndexedDB.
	}
}

/** Remove expired entries and their payloads. Best effort. */
export async function pruneExpiredCache(): Promise<void> {
	try {
		const db = await getDb();
		if (!db) return;
		const tx = db.transaction(['entries', 'payloads'], 'readwrite');
		const entriesStore = tx.objectStore('entries');
		const payloadsStore = tx.objectStore('payloads');
		const now = Date.now();
		let cursor = await entriesStore.openCursor();
		while (cursor) {
			if (cursor.value.expiresAt <= now) {
				await payloadsStore.delete(cursor.value.id);
				await cursor.delete();
			}
			cursor = await cursor.continue();
		}
		await tx.done;
	} catch {
		// ignore cache failures
	}
}

/** Clear all cached datasets (used by the manual refresh action). */
export async function clearCache(): Promise<void> {
	try {
		const db = await getDb();
		if (!db) return;
		const tx = db.transaction(['entries', 'payloads'], 'readwrite');
		await Promise.all([tx.objectStore('entries').clear(), tx.objectStore('payloads').clear()]);
		await tx.done;
	} catch {
		// ignore cache failures
	}
}
