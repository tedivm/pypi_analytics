import type { BreakdownRow, BucketTotalRow, TimeSeriesRow, VersionAdoptionRow } from './types';

export interface NamedSeries {
	name: string;
	values: number[];
}

/**
 * Keep the top N rows and fold the remainder into "Other". When a true range
 * total is supplied, the tail beyond the fetched rows is included in "Other".
 */
export function topWithOther(rows: BreakdownRow[], topN: number, total?: number): BreakdownRow[] {
	const sorted = [...rows].sort((a, b) => b.downloads - a.downloads);
	const top = sorted.slice(0, Math.max(0, topN));
	const topSum = top.reduce((sum, row) => sum + row.downloads, 0);
	const tail =
		total !== undefined
			? Math.max(0, total - topSum)
			: sorted.slice(Math.max(0, topN)).reduce((sum, row) => sum + row.downloads, 0);
	return tail > 0 ? [...top, { label: 'Other', downloads: tail }] : top;
}

/** Align rows for one or more projects into dense bucket arrays. */
export function buildTimeSeriesMatrix(
	rows: TimeSeriesRow[],
	packages: string[]
): { buckets: string[]; series: NamedSeries[] } {
	const bucketSet = new Set<string>();
	const byBucketAndProject = new Map<string, number>();
	for (const row of rows) {
		bucketSet.add(row.bucket);
		byBucketAndProject.set(`${row.bucket}\u0000${row.project}`, row.downloads);
	}
	const buckets = [...bucketSet].sort();
	const series = packages.map((name) => ({
		name,
		values: buckets.map((bucket) => byBucketAndProject.get(`${bucket}\u0000${name}`) ?? 0)
	}));
	return { buckets, series };
}

/** Rebase each series to 100 at its first bucket (zero stays zero). */
export function indexSeriesValues(values: number[]): number[] {
	const base = values[0] ?? 0;
	if (base <= 0) return values.map(() => 0);
	return values.map((value) => (value / base) * 100);
}

export function buildVersionAdoptionData(
	rows: VersionAdoptionRow[],
	totals: BucketTotalRow[]
): { buckets: string[]; series: (NamedSeries & { isOther: boolean })[] } {
	const bucketSet = new Set<string>();
	for (const row of rows) bucketSet.add(row.bucket);
	for (const row of totals) bucketSet.add(row.bucket);
	const buckets = [...bucketSet].sort();

	const byVersion = new Map<string, Map<string, number>>();
	const versionTotals = new Map<string, number>();
	for (const row of rows) {
		const label = row.version || '(unknown)';
		if (!byVersion.has(label)) byVersion.set(label, new Map());
		byVersion.get(label)?.set(row.bucket, row.downloads);
		versionTotals.set(label, (versionTotals.get(label) ?? 0) + row.downloads);
	}

	const orderedVersions = [...versionTotals.entries()]
		.sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
		.map(([version]) => version);

	const totalByBucket = new Map(totals.map((row) => [row.bucket, row.downloads]));
	const series: (NamedSeries & { isOther: boolean })[] = orderedVersions.map((version) => {
		const valuesByBucket = byVersion.get(version) ?? new Map<string, number>();
		return {
			name: version,
			values: buckets.map((bucket) => valuesByBucket.get(bucket) ?? 0),
			isOther: false
		};
	});

	const hasOther = totals.length > 0;
	if (hasOther) {
		const otherValues = buckets.map((bucket) => {
			const total = totalByBucket.get(bucket) ?? 0;
			const accounted = orderedVersions.reduce(
				(sum, version) => sum + (byVersion.get(version)?.get(bucket) ?? 0),
				0
			);
			return Math.max(0, total - accounted);
		});
		if (otherValues.some((value) => value > 0)) {
			series.push({ name: 'Other', values: otherValues, isOther: true });
		}
	}

	return { buckets, series };
}
