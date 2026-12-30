import { describe, expect, it } from 'vitest';
import {
	buildBreakdownQuery,
	buildBucketTotalsQuery,
	buildCountryNamesQuery,
	buildFreshnessQuery,
	buildKpiQuery,
	buildSearchQuery,
	buildTimeSeriesQuery,
	buildVersionAdoptionQuery,
	bucketExpression
} from './sql';

const range = { start: '2026-01-01', end: '2026-12-29' };
const previous = { start: '2025-01-03', end: '2025-12-31' };

describe('SQL builders', () => {
	it('builds freshness and country queries', () => {
		expect(buildFreshnessQuery().sql).toContain('pypi.pypi_downloads_max_min');
		expect(buildCountryNamesQuery().sql).toContain('FROM pypi.countries');
	});

	it('binds search terms and limits', () => {
		const query = buildSearchQuery('  Requests ', 10);
		expect(query.params).toEqual({ q: 'requests', limit: '10' });
		expect(query.sql).toContain('{q:String}');
		expect(query.sql).toContain('LIMIT {limit:UInt32}');
		expect(query.sql).not.toContain('requests');
		const clamped = buildSearchQuery('x', 500);
		expect(clamped.params.limit).toBe('25');
		expect(() => buildSearchQuery('   ')).toThrow();
	});

	it('builds parameterized KPI queries', () => {
		const query = buildKpiQuery('requests', range, previous, '2026-12-29');
		expect(query.params).toEqual({
			pkg: 'requests',
			latest: '2026-12-29',
			start: '2026-01-01',
			end: '2026-12-29',
			prevStart: '2025-01-03',
			prevEnd: '2025-12-31'
		});
		expect(query.sql).not.toContain('requests');
		expect(query.sql).toContain('sumIf(count, date = {latest:Date})');
	});

	it('validates package names before building queries', () => {
		expect(() => buildKpiQuery("requests'; DROP TABLE x", range, previous, '2026-12-29')).toThrow();
		expect(() => buildTimeSeriesQuery([], range, 'day')).toThrow();
		expect(() => buildTimeSeriesQuery(['a', 'b', 'c', 'd', 'e'], range, 'day')).toThrow();
	});

	it('builds multi-package time series queries with bound names', () => {
		const query = buildTimeSeriesQuery(['requests', 'numpy'], range, 'week');
		expect(query.params).toEqual({
			start: '2026-01-01',
			end: '2026-12-29',
			pkg0: 'requests',
			pkg1: 'numpy'
		});
		expect(query.sql).toContain('project IN ({pkg0:String}, {pkg1:String})');
		expect(query.sql).toContain('toMonday(date)');
		expect(query.sql).not.toContain('requests');
		expect(bucketExpression('month')).toBe('toStartOfMonth(date)');
	});

	it('builds breakdown queries for each dimension', () => {
		const python = buildBreakdownQuery('python', 'numpy', range);
		expect(python.sql).toContain('python_minor AS label');
		expect(python.sql).toContain('GROUP BY python_minor');
		const installer = buildBreakdownQuery('installer', 'numpy', range);
		expect(installer.sql).toContain('by_installer_by_type');
		expect(installer.sql).toContain('installer AS label');
		const filetype = buildBreakdownQuery('filetype', 'numpy', range);
		expect(filetype.sql).toContain('type AS label');
		const country = buildBreakdownQuery('country', 'numpy', range);
		expect(country.sql).toContain('country_code AS label');
		expect(country.params.pkg).toBe('numpy');
	});

	it('builds version adoption and bucket total queries', () => {
		const adoption = buildVersionAdoptionQuery('requests', range, 'month', 8);
		expect(adoption.params).toEqual({
			pkg: 'requests',
			start: '2026-01-01',
			end: '2026-12-29',
			topN: '8'
		});
		expect(adoption.sql).toContain('LIMIT {topN:UInt32}');
		expect(adoption.sql).toContain('toStartOfMonth(date)');
		const totals = buildBucketTotalsQuery('requests', range, 'day');
		expect(totals.sql).toContain('GROUP BY bucket');
		expect(totals.params.pkg).toBe('requests');
	});
});
