export type Theme = 'dark' | 'light';

const STORAGE_KEY = 'pypi-analytics-theme';

let current = $state<Theme>('dark');
let initialized = $state(false);

function applyTheme(next: Theme): void {
	if (typeof document !== 'undefined') {
		document.documentElement.dataset.theme = next;
	}
}

export const theme = {
	get value(): Theme {
		return current;
	},
	get initialized(): boolean {
		return initialized;
	},
	init(): void {
		if (initialized || typeof window === 'undefined') return;
		try {
			const stored = localStorage.getItem(STORAGE_KEY);
			if (stored === 'light' || stored === 'dark') current = stored;
		} catch {
			// ignore storage failures
		}
		applyTheme(current);
		initialized = true;
	},
	set(next: Theme): void {
		current = next;
		applyTheme(next);
		try {
			localStorage.setItem(STORAGE_KEY, next);
		} catch {
			// ignore storage failures
		}
	},
	toggle(): void {
		this.set(current === 'dark' ? 'light' : 'dark');
	}
};
