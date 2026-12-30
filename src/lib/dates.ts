import {
	addDays,
	differenceInCalendarDays,
	format,
	isValid,
	parseISO,
	startOfMonth,
	startOfWeek,
	subDays,
	subMonths,
	subYears
} from 'date-fns';
import { MAX_RESULT_ROWS } from './constants';
import type { DateBounds, DateRange, Granularity, RangePreset } from './types';

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const GRANULARITY_ORDER: Granularity[] = ['day', 'week', 'month'];

/** Parse a strict YYYY-MM-DD calendar date. Returns null for impossible dates. */
export function parseIsoDateStrict(value: string): Date | null {
	if (!ISO_DATE_RE.test(value)) return null;
	const parsed = parseISO(value);
	if (!isValid(parsed)) return null;
	return format(parsed, 'yyyy-MM-dd') === value ? parsed : null;
}

export function isValidIsoDate(value: string): boolean {
	return parseIsoDateStrict(value) !== null;
}

export function toIsoDate(date: Date): string {
	return format(date, 'yyyy-MM-dd');
}

function clampIsoDate(value: string, earliest: string, latest: string): string {
	if (value < earliest) return earliest;
	if (value > latest) return latest;
	return value;
}

/**
 * Resolve a range preset (or a custom range) against the dataset bounds.
 * Custom ranges with invalid/out-of-order dates fall back to the default 1Y window.
 */
export function resolveRange(
	preset: RangePreset,
	bounds: DateBounds,
	custom?: Partial<DateRange>
): DateRange {
	const earliest = parseIsoDateStrict(bounds.earliest) ?? new Date();
	const latest = parseIsoDateStrict(bounds.latest) ?? new Date();
	const earliestIso = toIsoDate(earliest);
	const latestIso = toIsoDate(latest);

	if (preset === 'custom') {
		const rawStart = custom?.start ?? '';
		const rawEnd = custom?.end ?? '';
		const startDate = parseIsoDateStrict(rawStart);
		const endDate = parseIsoDateStrict(rawEnd);
		if (startDate && endDate && rawStart <= rawEnd) {
			const start = clampIsoDate(rawStart, earliestIso, latestIso);
			const end = clampIsoDate(rawEnd, earliestIso, latestIso);
			if (start <= end) return { start, end };
		}
		return resolveRange('1y', bounds);
	}

	if (preset === 'all') {
		return { start: earliestIso, end: latestIso };
	}

	let startDate: Date;
	switch (preset) {
		case '30d':
			startDate = subDays(latest, 29);
			break;
		case '90d':
			startDate = subDays(latest, 89);
			break;
		case '6m':
			startDate = addDays(subMonths(latest, 6), 1);
			break;
		case '1y':
			startDate = addDays(subYears(latest, 1), 1);
			break;
		case '3y':
			startDate = addDays(subYears(latest, 3), 1);
			break;
		case '5y':
			startDate = addDays(subYears(latest, 5), 1);
			break;
		default:
			startDate = addDays(subYears(latest, 1), 1);
	}
	if (startDate < earliest) startDate = earliest;
	return { start: toIsoDate(startDate), end: latestIso };
}

/** Inclusive number of calendar days covered by a range. */
export function rangeDays(range: DateRange): number {
	const start = parseIsoDateStrict(range.start);
	const end = parseIsoDateStrict(range.end);
	if (!start || !end) return 1;
	return Math.max(1, differenceInCalendarDays(end, start) + 1);
}

/** The immediately preceding range of equal length. */
export function previousRange(range: DateRange): DateRange {
	const start = parseIsoDateStrict(range.start);
	if (!start) return range;
	const length = rangeDays(range);
	const prevEnd = subDays(start, 1);
	const prevStart = subDays(prevEnd, length - 1);
	return { start: toIsoDate(prevStart), end: toIsoDate(prevEnd) };
}

/** Default granularity for a range length in days. */
export function defaultGranularityForDays(days: number): Granularity {
	if (days <= 366) return 'day';
	if (days <= 1097) return 'week';
	return 'month';
}

export function defaultGranularityForPreset(
	preset: RangePreset,
	custom?: Partial<DateRange>
): Granularity {
	switch (preset) {
		case '30d':
		case '90d':
		case '6m':
		case '1y':
			return 'day';
		case '3y':
			return 'week';
		case '5y':
		case 'all':
			return 'month';
		case 'custom': {
			const start = custom?.start ?? '';
			const end = custom?.end ?? '';
			if (isValidIsoDate(start) && isValidIsoDate(end) && start <= end) {
				return defaultGranularityForDays(rangeDays({ start, end }));
			}
			return 'day';
		}
	}
}

/** Conservative bucket-count estimate (calendar alignment can add a bucket). */
export function estimateBuckets(dayCount: number, granularity: Granularity): number {
	if (granularity === 'day') return dayCount;
	if (granularity === 'week') return Math.ceil(dayCount / 7) + 1;
	return Math.ceil(dayCount / 28) + 1;
}

/**
 * Ensure a query returning one row per bucket per series stays under the
 * public endpoint's row cap by stepping to a coarser granularity when needed.
 */
export function coarsenGranularity(
	requested: Granularity,
	range: DateRange,
	seriesCount: number,
	maxRows = MAX_RESULT_ROWS
): { granularity: Granularity; adjusted: boolean } {
	const days = rangeDays(range);
	const startIndex = GRANULARITY_ORDER.indexOf(requested);
	let index = startIndex;
	while (index < GRANULARITY_ORDER.length - 1) {
		const candidate = GRANULARITY_ORDER[index];
		if (estimateBuckets(days, candidate) * Math.max(1, seriesCount) <= maxRows) break;
		index += 1;
	}
	const granularity = GRANULARITY_ORDER[index];
	return { granularity, adjusted: index !== startIndex };
}

export function granularityLabel(granularity: Granularity): string {
	if (granularity === 'week') return 'Weekly';
	if (granularity === 'month') return 'Monthly';
	return 'Daily';
}

/** Returns true when the ISO date is inside the inclusive range. */
export function isDateInRange(iso: string, range: DateRange): boolean {
	return iso >= range.start && iso <= range.end;
}

/** Map an ISO date to the bucket key produced by ClickHouse for a granularity. */
export function bucketKeyForDate(iso: string, granularity: Granularity): string {
	const parsed = parseIsoDateStrict(iso);
	if (!parsed) return iso;
	if (granularity === 'week') return toIsoDate(startOfWeek(parsed, { weekStartsOn: 1 }));
	if (granularity === 'month') return toIsoDate(startOfMonth(parsed));
	return iso;
}
