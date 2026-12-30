import { format, parseISO } from 'date-fns';

const fullNumberFormatter = new Intl.NumberFormat('en-US');
const compactNumberFormatter = new Intl.NumberFormat('en-US', {
	notation: 'compact',
	maximumFractionDigits: 1
});

export function formatNumber(value: number): string {
	if (!Number.isFinite(value)) return '—';
	return fullNumberFormatter.format(Math.round(value));
}

export function formatCompact(value: number): string {
	if (!Number.isFinite(value)) return '—';
	return compactNumberFormatter.format(value);
}

export function formatPercent(value: number, fractionDigits = 1): string {
	if (!Number.isFinite(value)) return '—';
	return `${value.toFixed(fractionDigits)}%`;
}

export function formatChangePercent(value: number | null): string {
	if (value === null || !Number.isFinite(value)) return 'n/a';
	const sign = value > 0 ? '+' : '';
	return `${sign}${value.toFixed(1)}%`;
}

/** Format an ISO date (YYYY-MM-DD) as e.g. "Dec 29, 2026". */
export function formatIsoDate(iso: string, includeYear = true): string {
	const parsed = parseISO(iso);
	if (Number.isNaN(parsed.getTime())) return iso;
	return format(parsed, includeYear ? 'MMM d, yyyy' : 'MMM d');
}

/** Format a YYYY-MM-DD bucket for tooltips/axes depending on granularity. */
export function formatBucket(bucket: string, granularity: 'day' | 'week' | 'month'): string {
	const parsed = parseISO(bucket);
	if (Number.isNaN(parsed.getTime())) return bucket;
	if (granularity === 'month') return format(parsed, 'MMM yyyy');
	if (granularity === 'week') return `Week of ${format(parsed, 'MMM d, yyyy')}`;
	return format(parsed, 'MMM d, yyyy');
}

export function formatAxisBucket(bucket: string, granularity: 'day' | 'week' | 'month'): string {
	const parsed = parseISO(bucket);
	if (Number.isNaN(parsed.getTime())) return bucket;
	return granularity === 'month' ? format(parsed, 'MMM yy') : format(parsed, 'MMM d');
}

export function escapeHtml(value: string): string {
	return value
		.replaceAll('&', '&amp;')
		.replaceAll('<', '&lt;')
		.replaceAll('>', '&gt;')
		.replaceAll('"', '&quot;')
		.replaceAll("'", '&#39;');
}
