import { DEFAULT_TOP_VERSIONS, MAX_OTHER_PACKAGES, TOP_VERSION_OPTIONS } from './constants';
import { defaultGranularityForPreset, isValidIsoDate } from './dates';
import { isValidPackageName, normalizePackageName } from './names';
import type {
	ChartScale,
	ComparisonMode,
	CountryView,
	Granularity,
	RangePreset,
	ViewState
} from './types';

const RANGE_PRESETS: RangePreset[] = ['30d', '90d', '6m', '1y', '3y', '5y', 'all', 'custom'];
const GRANULARITIES: Granularity[] = ['day', 'week', 'month'];

export interface SearchParamsLike {
	get(name: string): string | null;
}

export const DEFAULT_VIEW_STATE: ViewState = {
	range: '1y',
	granularity: 'day',
	scale: 'linear',
	markers: true,
	topVersions: DEFAULT_TOP_VERSIONS,
	compare: [],
	comparisonMode: 'raw',
	countryView: 'bar'
};

function parsePreset(value: string | null): RangePreset | null {
	return value && RANGE_PRESETS.includes(value as RangePreset) ? (value as RangePreset) : null;
}

function parseGranularity(value: string | null): Granularity | null {
	return value && GRANULARITIES.includes(value as Granularity) ? (value as Granularity) : null;
}

function parseCompare(value: string | null, primaryName?: string): string[] {
	if (!value) return [];
	const seen = new Set<string>();
	const result: string[] = [];
	for (const part of value.split(',')) {
		const name = normalizePackageName(part);
		if (!isValidPackageName(name)) continue;
		if (primaryName && name === primaryName) continue;
		if (seen.has(name)) continue;
		seen.add(name);
		result.push(name);
		if (result.length >= MAX_OTHER_PACKAGES) break;
	}
	return result;
}

/** Parse and validate view state from URL search params, coercing invalid values to defaults. */
export function parseUrlState(params: SearchParamsLike, primaryName?: string): ViewState {
	let range: RangePreset = parsePreset(params.get('range')) ?? DEFAULT_VIEW_STATE.range;
	let from: string | undefined;
	let to: string | undefined;

	if (range === 'custom') {
		const rawFrom = params.get('from') ?? '';
		const rawTo = params.get('to') ?? '';
		if (isValidIsoDate(rawFrom) && isValidIsoDate(rawTo) && rawFrom <= rawTo) {
			from = rawFrom;
			to = rawTo;
		} else {
			range = DEFAULT_VIEW_STATE.range;
		}
	}

	const granularity: Granularity =
		parseGranularity(params.get('granularity')) ??
		defaultGranularityForPreset(range, from && to ? { start: from, end: to } : undefined);

	const scale: ChartScale = params.get('scale') === 'log' ? 'log' : 'linear';
	const markersParam = params.get('markers');
	const markers = markersParam === null ? true : !['0', 'false', 'off'].includes(markersParam);

	const versionParam = Number(params.get('versions'));
	const topVersions = (TOP_VERSION_OPTIONS as readonly number[]).includes(versionParam)
		? versionParam
		: DEFAULT_TOP_VERSIONS;

	const comparisonMode: ComparisonMode = params.get('cmpMode') === 'indexed' ? 'indexed' : 'raw';
	const countryView: CountryView = params.get('country') === 'map' ? 'map' : 'bar';

	return {
		range,
		from,
		to,
		granularity,
		scale,
		markers,
		topVersions,
		compare: parseCompare(params.get('cmp'), primaryName),
		comparisonMode,
		countryView
	};
}

/** Serialize view state into compact, shareable query params. */
export function serializeUrlState(state: ViewState): URLSearchParams {
	const params = new URLSearchParams();
	params.set('range', state.range);
	if (state.range === 'custom' && state.from && state.to) {
		params.set('from', state.from);
		params.set('to', state.to);
	}
	params.set('granularity', state.granularity);
	if (state.scale === 'log') params.set('scale', 'log');
	if (!state.markers) params.set('markers', '0');
	params.set('versions', String(state.topVersions));
	if (state.compare.length > 0) params.set('cmp', state.compare.join(','));
	if (state.comparisonMode === 'indexed') params.set('cmpMode', 'indexed');
	if (state.countryView === 'map') params.set('country', 'map');
	return params;
}

/** Build the canonical query suffix (including leading "?" when non-empty). */
export function serializeUrlStateString(state: ViewState): string {
	const query = serializeUrlState(state).toString();
	return query ? `?${query}` : '';
}
