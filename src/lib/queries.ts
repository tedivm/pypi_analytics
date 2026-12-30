import {
	buildBreakdownQuery,
	buildBucketTotalsQuery,
	buildCountryNamesQuery,
	buildFreshnessQuery,
	buildKpiQuery,
	buildSearchQuery,
	buildTimeSeriesQuery,
	buildVersionAdoptionQuery
} from './sql';
import { buildCacheKey, getCached, setCached } from './cache';
import {
	clickhouseQuery,
	ClickHouseError,
	toNumber,
	toText,
	type ClickHouseRow
} from './clickhouse';
import { DATA_TTL_MS, METADATA_TTL_MS } from './constants';
import { isValidIsoDate, rangeDays } from './dates';
import type {
	BreakdownDimension,
	BreakdownRow,
	BucketTotalRow,
	DateBounds,
	DateRange,
	Granularity,
	KpiData,
	SearchResult,
	TimeSeriesRow,
	VersionAdoptionRow
} from './types';

async function runCached<T>(options: {
	kind: string;
	parts: Record<string, unknown>;
	ttlMs: number;
	signal?: AbortSignal;
	load: () => Promise<T>;
}): Promise<T> {
	const key = buildCacheKey(options.kind, options.parts);
	const cached = await getCached<T>(key);
	if (cached !== undefined) return cached;
	const data = await options.load();
	if (options.signal?.aborted) {
		throw options.signal.reason instanceof Error
			? options.signal.reason
			: new DOMException('Aborted', 'AbortError');
	}
	await setCached(key, options.kind, data, options.ttlMs);
	return data;
}

export async function fetchFreshness(signal?: AbortSignal): Promise<DateBounds> {
	return runCached({
		kind: 'freshness',
		parts: {},
		ttlMs: DATA_TTL_MS,
		signal,
		load: async () => {
			const { sql, params } = buildFreshnessQuery();
			const rows = await clickhouseQuery(sql, params, { signal });
			const row = rows[0];
			const earliest = toText(row?.earliest);
			const latest = toText(row?.latest);
			if (!isValidIsoDate(earliest) || !isValidIsoDate(latest)) {
				throw new ClickHouseError('ClickHouse returned unexpected dataset freshness data.');
			}
			return { earliest, latest };
		}
	});
}

export async function searchPackages(term: string, signal?: AbortSignal): Promise<SearchResult[]> {
	const { sql, params } = buildSearchQuery(term, 10);
	const rows = await clickhouseQuery(sql, params, { signal });
	return rows
		.map((row) => ({
			project: toText(row.project),
			downloads: toNumber(row.downloads)
		}))
		.filter((row) => row.project.length > 0);
}

export interface CountryName {
	code: string;
	name: string;
}

export async function fetchCountryNames(signal?: AbortSignal): Promise<CountryName[]> {
	return runCached({
		kind: 'countries',
		parts: {},
		ttlMs: METADATA_TTL_MS,
		signal,
		load: async () => {
			const { sql, params } = buildCountryNamesQuery();
			const rows = await clickhouseQuery(sql, params, { signal });
			return rows
				.map((row) => ({ code: toText(row.code), name: toText(row.name) }))
				.filter((row) => row.code.length > 0);
		}
	});
}

export async function fetchKpis(
	pkg: string,
	range: DateRange,
	previous: DateRange,
	latest: string,
	signal?: AbortSignal
): Promise<KpiData> {
	return runCached({
		kind: 'kpi',
		parts: { pkg, range, previous, latest },
		ttlMs: DATA_TTL_MS,
		signal,
		load: async () => {
			const { sql, params } = buildKpiQuery(pkg, range, previous, latest);
			const rows = await clickhouseQuery(sql, params, { signal });
			const row: ClickHouseRow | undefined = rows[0];
			const lastDay = toNumber(row?.last_day);
			const last7d = toNumber(row?.last_7d);
			const last30d = toNumber(row?.last_30d);
			const allTime = toNumber(row?.all_time);
			const rangeTotal = toNumber(row?.range_total);
			const previousTotal = toNumber(row?.previous_total);
			const days = rangeDays(range);
			const changePercent =
				previousTotal > 0 ? ((rangeTotal - previousTotal) / previousTotal) * 100 : null;
			return {
				lastDay,
				last7d,
				last30d,
				allTime,
				rangeTotal,
				previousTotal,
				rangeStart: range.start,
				rangeEnd: range.end,
				rangeDays: days,
				averagePerDay: rangeTotal / days,
				changePercent
			};
		}
	});
}

export async function fetchTimeSeries(
	packages: string[],
	range: DateRange,
	granularity: Granularity,
	signal?: AbortSignal
): Promise<TimeSeriesRow[]> {
	return runCached({
		kind: 'timeseries',
		parts: { packages, range, granularity },
		ttlMs: DATA_TTL_MS,
		signal,
		load: async () => {
			const { sql, params } = buildTimeSeriesQuery(packages, range, granularity);
			const rows = await clickhouseQuery(sql, params, { signal });
			return rows.map((row) => ({
				bucket: toText(row.bucket),
				project: toText(row.project),
				downloads: toNumber(row.downloads)
			}));
		}
	});
}

export async function fetchBreakdown(
	dimension: BreakdownDimension,
	pkg: string,
	range: DateRange,
	signal?: AbortSignal
): Promise<BreakdownRow[]> {
	return runCached({
		kind: 'breakdown',
		parts: { dimension, pkg, range },
		ttlMs: DATA_TTL_MS,
		signal,
		load: async () => {
			const { sql, params } = buildBreakdownQuery(dimension, pkg, range);
			const rows = await clickhouseQuery(sql, params, { signal });
			return rows.map((row) => ({
				label: toText(row.label),
				downloads: toNumber(row.downloads)
			}));
		}
	});
}

export interface VersionAdoptionData {
	rows: VersionAdoptionRow[];
	totals: BucketTotalRow[];
}

export async function fetchVersionAdoption(
	pkg: string,
	range: DateRange,
	granularity: Granularity,
	topN: number,
	signal?: AbortSignal
): Promise<VersionAdoptionData> {
	return runCached({
		kind: 'versions',
		parts: { pkg, range, granularity, topN },
		ttlMs: DATA_TTL_MS,
		signal,
		load: async () => {
			const versionQuery = buildVersionAdoptionQuery(pkg, range, granularity, topN);
			const totalsQuery = buildBucketTotalsQuery(pkg, range, granularity);
			const [versionRows, totalRows] = await Promise.all([
				clickhouseQuery(versionQuery.sql, versionQuery.params, { signal }),
				clickhouseQuery(totalsQuery.sql, totalsQuery.params, { signal })
			]);
			return {
				rows: versionRows.map((row) => ({
					bucket: toText(row.bucket),
					version: toText(row.version),
					downloads: toNumber(row.downloads)
				})),
				totals: totalRows.map((row) => ({
					bucket: toText(row.bucket),
					downloads: toNumber(row.downloads)
				}))
			};
		}
	});
}
