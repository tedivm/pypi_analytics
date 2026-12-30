import type { RecentPackage } from './types';

const STORAGE_KEY = 'pypi-analytics-recent';
const MAX_RECENT = 8;

let items = $state<RecentPackage[]>([]);
let loaded = $state(false);

function persist(): void {
	try {
		localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
	} catch {
		// ignore storage failures
	}
}

export const recentPackages = {
	get items(): RecentPackage[] {
		return items;
	},
	load(): void {
		if (loaded || typeof window === 'undefined') return;
		loaded = true;
		try {
			const raw = localStorage.getItem(STORAGE_KEY);
			if (!raw) return;
			const parsed: unknown = JSON.parse(raw);
			if (Array.isArray(parsed)) {
				items = parsed
					.filter(
						(entry): entry is RecentPackage =>
							typeof entry === 'object' &&
							entry !== null &&
							typeof (entry as RecentPackage).name === 'string' &&
							typeof (entry as RecentPackage).visitedAt === 'number'
					)
					.slice(0, MAX_RECENT);
			}
		} catch {
			// ignore malformed storage
		}
	},
	add(name: string, displayName?: string): void {
		if (!name) return;
		recentPackages.load();
		const next: RecentPackage = {
			name,
			displayName: displayName || name,
			visitedAt: Date.now()
		};
		items = [next, ...items.filter((item) => item.name !== name)].slice(0, MAX_RECENT);
		persist();
	},
	clear(): void {
		items = [];
		persist();
	}
};
