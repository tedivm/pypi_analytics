import { describe, expect, it } from 'vitest';
import {
	DEFAULT_VIEW_STATE,
	parseUrlState,
	serializeUrlState,
	serializeUrlStateString
} from './url-state';

describe('URL view state', () => {
	it('returns defaults for empty params', () => {
		expect(parseUrlState(new URLSearchParams())).toEqual(DEFAULT_VIEW_STATE);
	});

	it('parses valid state', () => {
		const params = new URLSearchParams(
			'range=custom&from=2024-01-01&to=2024-06-30&granularity=week&scale=log&markers=0&versions=10&cmp=numpy,Requests,numpy,bad%20name&cmpMode=indexed&country=map'
		);
		expect(parseUrlState(params, 'requests')).toEqual({
			range: 'custom',
			from: '2024-01-01',
			to: '2024-06-30',
			granularity: 'week',
			scale: 'log',
			markers: false,
			topVersions: 10,
			compare: ['numpy'],
			comparisonMode: 'indexed',
			countryView: 'map'
		});
	});

	it('coerces invalid values to defaults', () => {
		const params = new URLSearchParams(
			'range=custom&from=2024-02-31&to=2024-01-01&granularity=year&scale=sqrt&markers=wat&versions=7&cmpMode=weird&country=globe'
		);
		const state = parseUrlState(params, 'requests');
		expect(state.range).toBe('1y');
		expect(state.from).toBeUndefined();
		expect(state.to).toBeUndefined();
		expect(state.granularity).toBe('day');
		expect(state.scale).toBe('linear');
		expect(state.markers).toBe(true);
		expect(state.topVersions).toBe(8);
		expect(state.comparisonMode).toBe('raw');
		expect(state.countryView).toBe('bar');
	});

	it('excludes the primary package from comparisons and caps total count', () => {
		const params = new URLSearchParams('cmp=requests,a,b,c,d');
		expect(parseUrlState(params, 'requests').compare).toEqual(['a', 'b', 'c']);
	});

	it('round-trips serialized state', () => {
		const state = {
			range: 'custom' as const,
			from: '2024-01-01',
			to: '2024-06-30',
			granularity: 'week' as const,
			scale: 'log' as const,
			markers: false,
			topVersions: 5,
			compare: ['numpy', 'pandas'],
			comparisonMode: 'indexed' as const,
			countryView: 'map' as const
		};
		const query = serializeUrlState(state);
		expect(parseUrlState(query, 'requests')).toEqual(state);
		expect(serializeUrlStateString(state).startsWith('?')).toBe(true);
		expect(serializeUrlStateString(DEFAULT_VIEW_STATE)).toContain('range=1y');
	});
});
