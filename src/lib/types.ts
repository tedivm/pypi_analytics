export type RangePreset = '30d' | '90d' | '6m' | '1y' | '3y' | '5y' | 'all' | 'custom';

export type Granularity = 'day' | 'week' | 'month';

export type ChartScale = 'linear' | 'log';

export type ComparisonMode = 'raw' | 'indexed';

export type CountryView = 'bar' | 'map';

export type BreakdownDimension =
	'python' | 'system' | 'installer' | 'filetype' | 'version' | 'country';

export interface DateBounds {
	earliest: string;
	latest: string;
}

export interface DateRange {
	start: string;
	end: string;
}

export interface ViewState {
	range: RangePreset;
	from?: string;
	to?: string;
	granularity: Granularity;
	scale: ChartScale;
	markers: boolean;
	topVersions: number;
	compare: string[];
	comparisonMode: ComparisonMode;
	countryView: CountryView;
}

export interface SearchResult {
	project: string;
	downloads: number;
}

export interface KpiData {
	lastDay: number;
	last7d: number;
	last30d: number;
	allTime: number;
	rangeTotal: number;
	previousTotal: number;
	rangeStart: string;
	rangeEnd: string;
	rangeDays: number;
	averagePerDay: number;
	changePercent: number | null;
}

export interface TimeSeriesRow {
	bucket: string;
	project: string;
	downloads: number;
}

export interface BreakdownRow {
	label: string;
	downloads: number;
}

export interface VersionAdoptionRow {
	bucket: string;
	version: string;
	downloads: number;
}

export interface BucketTotalRow {
	bucket: string;
	downloads: number;
}

export interface PackageRelease {
	version: string;
	uploadedAt: string;
	uploadedDate: string;
	yanked: boolean;
}

export interface PackageMetadata {
	name: string;
	normalizedName: string;
	version: string;
	summary: string;
	license: string;
	requiresPython: string;
	projectUrls: Record<string, string>;
	homePage: string | null;
	releases: PackageRelease[];
	releaseCount: number;
	latestReleaseAt: string | null;
}

export interface RecentPackage {
	name: string;
	displayName: string;
	visitedAt: number;
}
