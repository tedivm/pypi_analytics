import { createQuery, keepPreviousData } from '@tanstack/svelte-query';
import { DATA_TTL_MS, METADATA_TTL_MS } from './constants';
import { previousRange } from './dates';
import { isValidPackageName } from './names';
import { PackageNotFoundError, fetchPackageMetadata } from './pypi';
import {
	fetchBreakdown,
	fetchCountryNames,
	fetchFreshness,
	fetchKpis,
	fetchTimeSeries,
	fetchVersionAdoption,
	searchPackages
} from './queries';
import type { BreakdownDimension, DateRange, Granularity } from './types';

export function useFreshness(enabled: () => boolean = () => true) {
	return createQuery(() => ({
		queryKey: ['freshness'],
		queryFn: ({ signal }) => fetchFreshness(signal),
		enabled: enabled(),
		staleTime: DATA_TTL_MS
	}));
}

export function useSearchResults(term: () => string) {
	return createQuery(() => ({
		queryKey: ['search', term()],
		queryFn: ({ signal }) => searchPackages(term(), signal),
		enabled: term().trim().length > 0,
		staleTime: 5 * 60 * 1000,
		gcTime: 10 * 60 * 1000,
		placeholderData: keepPreviousData,
		retry: 1
	}));
}

export function usePackageMetadata(name: () => string, enabled: () => boolean = () => true) {
	return createQuery(() => ({
		queryKey: ['pypi-metadata', name()],
		queryFn: ({ signal }) => fetchPackageMetadata(name(), signal),
		enabled: enabled() && isValidPackageName(name()),
		staleTime: METADATA_TTL_MS,
		retry: (failureCount: number, error: Error) =>
			!(error instanceof PackageNotFoundError) && failureCount < 1
	}));
}

export function useKpis(
	pkg: () => string,
	range: () => DateRange,
	latest: () => string | undefined,
	enabled: () => boolean = () => true
) {
	return createQuery(() => {
		const currentRange = range();
		const latestDate = latest();
		const previous = previousRange(currentRange);
		return {
			queryKey: ['kpis', pkg(), currentRange, previous, latestDate],
			queryFn: ({ signal }) => {
				if (!latestDate) throw new Error('Dataset freshness is not available yet.');
				return fetchKpis(pkg(), currentRange, previous, latestDate, signal);
			},
			enabled: enabled() && Boolean(latestDate) && isValidPackageName(pkg()),
			staleTime: DATA_TTL_MS
		};
	});
}

export function useTimeSeries(
	packages: () => string[],
	range: () => DateRange,
	granularity: () => Granularity,
	enabled: () => boolean = () => true
) {
	return createQuery(() => {
		const names = packages();
		const currentRange = range();
		const currentGranularity = granularity();
		return {
			queryKey: ['timeseries', names, currentRange, currentGranularity],
			queryFn: ({ signal }) => fetchTimeSeries(names, currentRange, currentGranularity, signal),
			enabled: enabled() && names.length > 0 && names.every(isValidPackageName),
			staleTime: DATA_TTL_MS
		};
	});
}

export function useBreakdown(
	dimension: () => BreakdownDimension,
	pkg: () => string,
	range: () => DateRange,
	enabled: () => boolean = () => true
) {
	return createQuery(() => {
		const currentRange = range();
		const currentDimension = dimension();
		return {
			queryKey: ['breakdown', currentDimension, pkg(), currentRange],
			queryFn: ({ signal }) => fetchBreakdown(currentDimension, pkg(), currentRange, signal),
			enabled: enabled() && isValidPackageName(pkg()),
			staleTime: DATA_TTL_MS
		};
	});
}

export function useCountries(enabled: () => boolean = () => true) {
	return createQuery(() => ({
		queryKey: ['countries'],
		queryFn: ({ signal }) => fetchCountryNames(signal),
		enabled: enabled(),
		staleTime: METADATA_TTL_MS
	}));
}

export function useVersionAdoption(
	pkg: () => string,
	range: () => DateRange,
	granularity: () => Granularity,
	topN: () => number,
	enabled: () => boolean = () => true
) {
	return createQuery(() => {
		const currentRange = range();
		const currentGranularity = granularity();
		const currentTopN = topN();
		return {
			queryKey: ['version-adoption', pkg(), currentRange, currentGranularity, currentTopN],
			queryFn: ({ signal }) =>
				fetchVersionAdoption(pkg(), currentRange, currentGranularity, currentTopN, signal),
			enabled: enabled() && isValidPackageName(pkg()),
			staleTime: DATA_TTL_MS
		};
	});
}
