import { asset } from '$app/paths';
import { ensureEChartsRegistered, registerMap } from '#lib/charts/register.js';

let loadPromise: Promise<void> | null = null;

/** Lazily load the bundled world countries GeoJSON and register it with ECharts. */
export function loadWorldMap(): Promise<void> {
	if (typeof window === 'undefined') return Promise.resolve();
	if (!loadPromise) {
		loadPromise = (async () => {
			ensureEChartsRegistered();
			const response = await fetch(asset('geo/world-countries.geo.json'));
			if (!response.ok) {
				throw new Error(`Could not load the world map (HTTP ${response.status}).`);
			}
			const geojson: unknown = await response.json();
			registerMap('world-countries', geojson as Parameters<typeof registerMap>[1]);
		})().catch((error: unknown) => {
			loadPromise = null;
			throw error;
		});
	}
	return loadPromise;
}
