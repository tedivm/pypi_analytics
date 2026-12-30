import { describe, expect, it } from 'vitest';
import {
	bucketKeyForDate,
	coarsenGranularity,
	defaultGranularityForDays,
	defaultGranularityForPreset,
	estimateBuckets,
	isValidIsoDate,
	parseIsoDateStrict,
	previousRange,
	rangeDays,
	resolveRange
} from './dates';

const bounds = { earliest: '2016-01-22', latest: '2026-12-29' };

describe('date range helpers', () => {
	it('parses strict ISO dates', () => {
		expect(isValidIsoDate('2026-12-29')).toBe(true);
		expect(isValidIsoDate('2026-02-31')).toBe(false);
		expect(isValidIsoDate('29-12-2026')).toBe(false);
		expect(parseIsoDateStrict('2026-13-01')).toBeNull();
	});

	it('resolves presets against dataset bounds', () => {
		expect(resolveRange('30d', bounds)).toEqual({ start: '2026-11-30', end: '2026-12-29' });
		expect(resolveRange('90d', bounds)).toEqual({ start: '2026-10-01', end: '2026-12-29' });
		expect(resolveRange('6m', bounds)).toEqual({ start: '2026-06-30', end: '2026-12-29' });
		expect(resolveRange('1y', bounds)).toEqual({ start: '2025-12-30', end: '2026-12-29' });
		expect(resolveRange('3y', bounds)).toEqual({ start: '2023-12-30', end: '2026-12-29' });
		expect(resolveRange('5y', bounds)).toEqual({ start: '2021-12-30', end: '2026-12-29' });
		expect(resolveRange('all', bounds)).toEqual({ start: '2016-01-22', end: '2026-12-29' });
	});

	it('clamps old presets to the earliest dataset date', () => {
		const earlyBounds = { earliest: '2016-01-22', latest: '2017-01-10' };
		expect(resolveRange('1y', earlyBounds)).toEqual({
			start: '2016-01-22',
			end: '2017-01-10'
		});
	});

	it('resolves custom ranges and falls back on invalid input', () => {
		expect(resolveRange('custom', bounds, { start: '2024-01-01', end: '2024-03-31' })).toEqual({
			start: '2024-01-01',
			end: '2024-03-31'
		});
		expect(resolveRange('custom', bounds, { start: '2015-01-01', end: '2030-01-01' })).toEqual({
			start: '2016-01-22',
			end: '2026-12-29'
		});
		expect(resolveRange('custom', bounds, { start: '2024-05-01', end: '2024-01-01' })).toEqual(
			resolveRange('1y', bounds)
		);
		expect(resolveRange('custom', bounds, { start: 'bad', end: '2024-01-01' })).toEqual(
			resolveRange('1y', bounds)
		);
	});

	it('computes inclusive day counts and previous ranges', () => {
		expect(rangeDays({ start: '2026-12-01', end: '2026-12-10' })).toBe(10);
		expect(previousRange({ start: '2026-12-01', end: '2026-12-10' })).toEqual({
			start: '2026-11-21',
			end: '2026-11-30'
		});
	});

	it('picks default granularity by range length', () => {
		expect(defaultGranularityForDays(30)).toBe('day');
		expect(defaultGranularityForDays(366)).toBe('day');
		expect(defaultGranularityForDays(367)).toBe('week');
		expect(defaultGranularityForDays(1097)).toBe('week');
		expect(defaultGranularityForDays(1098)).toBe('month');
		expect(defaultGranularityForPreset('1y')).toBe('day');
		expect(defaultGranularityForPreset('3y')).toBe('week');
		expect(defaultGranularityForPreset('all')).toBe('month');
		expect(defaultGranularityForPreset('custom', { start: '2026-01-01', end: '2026-01-31' })).toBe(
			'day'
		);
	});

	it('maps dates to ClickHouse bucket keys', () => {
		expect(bucketKeyForDate('2026-12-29', 'day')).toBe('2026-12-29');
		expect(bucketKeyForDate('2026-12-29', 'week')).toBe('2026-12-28');
		expect(bucketKeyForDate('2026-12-29', 'month')).toBe('2026-12-01');
	});

	it('coarsens granularity to stay under the row cap', () => {
		const all = resolveRange('all', bounds);
		expect(estimateBuckets(4000, 'week')).toBe(573);
		expect(coarsenGranularity('day', all, 1).granularity).toBe('day');
		expect(coarsenGranularity('day', all, 4)).toEqual({ granularity: 'week', adjusted: true });
		expect(coarsenGranularity('day', all, 8)).toEqual({ granularity: 'week', adjusted: true });
		expect(coarsenGranularity('week', all, 20, 1000).granularity).toBe('month');
		expect(coarsenGranularity('month', all, 8, 100)).toEqual({
			granularity: 'month',
			adjusted: false
		});
	});
});
