import { isValidPackageName } from './names';
import { MAX_COMPARE_PACKAGES } from './constants';
import type { BreakdownDimension, DateRange, Granularity } from './types';

export interface SqlQuery {
	sql: string;
	params: Record<string, string>;
}

const BREAKDOWN_SOURCES: Record<BreakdownDimension, { table: string; column: string }> = {
	python: {
		table: 'pypi.pypi_downloads_per_day_by_version_by_python',
		column: 'python_minor'
	},
	system: {
		table: 'pypi.pypi_downloads_per_day_by_version_by_system',
		column: 'system'
	},
	installer: {
		table: 'pypi.pypi_downloads_per_day_by_version_by_installer_by_type',
		column: 'installer'
	},
	filetype: {
		table: 'pypi.pypi_downloads_per_day_by_version_by_installer_by_type',
		column: 'type'
	},
	version: {
		table: 'pypi.pypi_downloads_per_day_by_version',
		column: 'version'
	},
	country: {
		table: 'pypi.pypi_downloads_per_day_by_version_by_country',
		column: 'country_code'
	}
};

function assertPackage(pkg: string): string {
	if (!isValidPackageName(pkg)) throw new Error(`Invalid package name: ${pkg}`);
	return pkg;
}

function assertPackages(packages: string[]): string[] {
	if (packages.length === 0) throw new Error('At least one package is required');
	if (packages.length > MAX_COMPARE_PACKAGES) {
		throw new Error(`At most ${MAX_COMPARE_PACKAGES} packages can be queried at once`);
	}
	return packages.map(assertPackage);
}

function assertRange(range: DateRange): DateRange {
	if (!range.start || !range.end || range.start > range.end) {
		throw new Error('Invalid date range');
	}
	return range;
}

export function bucketExpression(granularity: Granularity, column = 'date'): string {
	if (granularity === 'week') return `toMonday(${column})`;
	if (granularity === 'month') return `toStartOfMonth(${column})`;
	return `toDate(${column})`;
}

export function buildFreshnessQuery(): SqlQuery {
	return {
		sql: 'SELECT min(min_date) AS earliest, max(max_date) AS latest FROM pypi.pypi_downloads_max_min',
		params: {}
	};
}

export function buildSearchQuery(term: string, limit = 10): SqlQuery {
	const normalized = term
		.trim()
		.toLowerCase()
		.replace(/[-_.]+/g, '-');
	if (!normalized) throw new Error('Search term is required');
	const safeLimit = Math.min(Math.max(Math.trunc(limit), 1), 25);
	return {
		sql: `SELECT project, sum(count) AS downloads
FROM pypi.pypi_downloads
WHERE positionCaseInsensitive(project, {q:String}) > 0
GROUP BY project
ORDER BY downloads DESC
LIMIT {limit:UInt32}`,
		params: { q: normalized, limit: String(safeLimit) }
	};
}

export function buildKpiQuery(
	pkg: string,
	range: DateRange,
	previous: DateRange,
	latest: string
): SqlQuery {
	const validPkg = assertPackage(pkg);
	const current = assertRange(range);
	const prev = assertRange(previous);
	if (!latest) throw new Error('Latest data date is required');
	return {
		sql: `SELECT
  sumIf(count, date = {latest:Date}) AS last_day,
  sumIf(count, date > {latest:Date} - 7 AND date <= {latest:Date}) AS last_7d,
  sumIf(count, date > {latest:Date} - 30 AND date <= {latest:Date}) AS last_30d,
  sum(count) AS all_time,
  sumIf(count, date >= {start:Date} AND date <= {end:Date}) AS range_total,
  sumIf(count, date >= {prevStart:Date} AND date <= {prevEnd:Date}) AS previous_total
FROM pypi.pypi_downloads_per_day
WHERE project = {pkg:String}`,
		params: {
			pkg: validPkg,
			latest,
			start: current.start,
			end: current.end,
			prevStart: prev.start,
			prevEnd: prev.end
		}
	};
}

export function buildTimeSeriesQuery(
	packages: string[],
	range: DateRange,
	granularity: Granularity
): SqlQuery {
	const validPackages = assertPackages(packages);
	const validRange = assertRange(range);
	const params: Record<string, string> = {
		start: validRange.start,
		end: validRange.end
	};
	const placeholders = validPackages.map((pkg, index) => {
		const key = `pkg${index}`;
		params[key] = pkg;
		return `{${key}:String}`;
	});
	return {
		sql: `SELECT toString(${bucketExpression(granularity)}) AS bucket, project, sum(count) AS downloads
FROM pypi.pypi_downloads_per_day
WHERE project IN (${placeholders.join(', ')})
  AND date >= {start:Date}
  AND date <= {end:Date}
GROUP BY bucket, project
ORDER BY bucket, project
LIMIT 9500`,
		params
	};
}

export function buildBreakdownQuery(
	dimension: BreakdownDimension,
	pkg: string,
	range: DateRange
): SqlQuery {
	const validPkg = assertPackage(pkg);
	const validRange = assertRange(range);
	const source = BREAKDOWN_SOURCES[dimension];
	return {
		sql: `SELECT ${source.column} AS label, sum(count) AS downloads
FROM ${source.table}
WHERE project = {pkg:String}
  AND date >= {start:Date}
  AND date <= {end:Date}
GROUP BY ${source.column}
ORDER BY downloads DESC
LIMIT 300`,
		params: {
			pkg: validPkg,
			start: validRange.start,
			end: validRange.end
		}
	};
}

export function buildCountryNamesQuery(): SqlQuery {
	return {
		sql: 'SELECT code, name FROM pypi.countries ORDER BY code LIMIT 300',
		params: {}
	};
}

export function buildVersionAdoptionQuery(
	pkg: string,
	range: DateRange,
	granularity: Granularity,
	topN: number
): SqlQuery {
	const validPkg = assertPackage(pkg);
	const validRange = assertRange(range);
	const safeTopN = Math.min(Math.max(Math.trunc(topN), 1), 25);
	return {
		sql: `SELECT toString(${bucketExpression(granularity)}) AS bucket, version, sum(count) AS downloads
FROM pypi.pypi_downloads_per_day_by_version
WHERE project = {pkg:String}
  AND date >= {start:Date}
  AND date <= {end:Date}
  AND version IN (
    SELECT version
    FROM pypi.pypi_downloads_per_day_by_version
    WHERE project = {pkg:String}
      AND date >= {start:Date}
      AND date <= {end:Date}
    GROUP BY version
    ORDER BY sum(count) DESC
    LIMIT {topN:UInt32}
  )
GROUP BY bucket, version
ORDER BY bucket, version
LIMIT 9500`,
		params: {
			pkg: validPkg,
			start: validRange.start,
			end: validRange.end,
			topN: String(safeTopN)
		}
	};
}

export function buildBucketTotalsQuery(
	pkg: string,
	range: DateRange,
	granularity: Granularity
): SqlQuery {
	const validPkg = assertPackage(pkg);
	const validRange = assertRange(range);
	return {
		sql: `SELECT toString(${bucketExpression(granularity)}) AS bucket, sum(count) AS downloads
FROM pypi.pypi_downloads_per_day
WHERE project = {pkg:String}
  AND date >= {start:Date}
  AND date <= {end:Date}
GROUP BY bucket
ORDER BY bucket
LIMIT 9500`,
		params: {
			pkg: validPkg,
			start: validRange.start,
			end: validRange.end
		}
	};
}
