import type { CountryView, Granularity, RangePreset } from './types';

export const SITE_NAME = 'PyPI Analytics';
export const SITE_TAGLINE = 'Package download intelligence, 2016 to today.';

export const CLICKPY_URL = 'https://clickpy.clickhouse.com/';
export const CLICKHOUSE_URL = 'https://clickhouse.com/';
export const PYPI_URL = 'https://pypi.org/';

export const SOURCE_REPO_URL = 'https://github.com/tedivm/pypi_analytics';

export const ATTRIBUTION_DATA =
	"Download statistics are provided by ClickHouse's public ClickPy dataset (clickpy.clickhouse.com), sourced from PyPI's public BigQuery export. Package metadata and release dates come from the PyPI JSON API.";
export const ATTRIBUTION_INDEPENDENT =
	'This is an independent project. It is not affiliated with, sponsored by, or endorsed by ClickHouse, Inc. or the Python Software Foundation.';

export const COUNTING_CHANGE_DATE = '2026-08-24';
export const COUNTING_CHANGE_TITLE = 'PyPI counting change';
export const COUNTING_CHANGE_TEXT =
	'On 2026-08-24 PyPI stopped counting metadata and signature requests as downloads. Counts after that date are lower and more accurate; historical comparisons across the change are expected to be discontinuous.';

export const MIRROR_NOTE =
	'Dataset totals follow the ClickPy default and include mirror installs such as bandersnatch.';

export const MAX_COMPARE_PACKAGES = 4;
export const MAX_OTHER_PACKAGES = MAX_COMPARE_PACKAGES - 1;
export const TOP_VERSION_OPTIONS = [5, 8, 10] as const;
export const DEFAULT_TOP_VERSIONS = 8;

export const RANGE_PRESETS: { value: RangePreset; label: string; title: string }[] = [
	{ value: '30d', label: '30D', title: 'Last 30 days' },
	{ value: '90d', label: '90D', title: 'Last 90 days' },
	{ value: '6m', label: '6M', title: 'Last 6 months' },
	{ value: '1y', label: '1Y', title: 'Last year' },
	{ value: '3y', label: '3Y', title: 'Last 3 years' },
	{ value: '5y', label: '5Y', title: 'Last 5 years' },
	{ value: 'all', label: 'All', title: 'Full history (2016 to today)' },
	{ value: 'custom', label: 'Custom', title: 'Custom date range' }
];

export const GRANULARITIES: { value: Granularity; label: string }[] = [
	{ value: 'day', label: 'Daily' },
	{ value: 'week', label: 'Weekly' },
	{ value: 'month', label: 'Monthly' }
];

export const COUNTRY_VIEWS: { value: CountryView; label: string }[] = [
	{ value: 'bar', label: 'Bars' },
	{ value: 'map', label: 'Map' }
];

/** Delay before sending a keystroke to the shared ClickHouse endpoint. */
export const SEARCH_DEBOUNCE_MS = 250;

/** Maximum concurrent requests to the shared public ClickHouse endpoint. */
export const MAX_CONCURRENT_CLICKHOUSE = 3;

/** Maximum rows we allow a single series query to return. */
export const MAX_RESULT_ROWS = 8500;

/** Cache TTLs aligned with daily dataset refreshes. */
export const DATA_TTL_MS = 6 * 60 * 60 * 1000;
export const METADATA_TTL_MS = 24 * 60 * 60 * 1000;

export const PYPI_JSON_BASE = 'https://pypi.org/pypi';
export const CLICKHOUSE_ENDPOINT = 'https://sql-clickhouse.clickhouse.com/';
