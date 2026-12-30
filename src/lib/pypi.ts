import { createAbortError, withTimeoutSignal } from './abort';
import { PYPI_JSON_BASE } from './constants';
import type { DateRange, PackageMetadata, PackageRelease } from './types';

export class PackageNotFoundError extends Error {
	constructor(packageName: string) {
		super(`Package "${packageName}" was not found on PyPI.`);
		this.name = 'PackageNotFoundError';
	}
}

function asRecord(value: unknown): Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value)
		? (value as Record<string, unknown>)
		: {};
}

function asString(value: unknown): string {
	return typeof value === 'string' ? value : '';
}

function normalizeUploadTime(value: string): string | null {
	if (!/^\d{4}-\d{2}-\d{2}/.test(value)) return null;
	return value;
}

/** Convert a raw PyPI JSON payload into the metadata model used by the UI. */
export function mapPypiResponse(raw: unknown, normalizedName: string): PackageMetadata {
	const root = asRecord(raw);
	const info = asRecord(root.info);
	const rawReleases = asRecord(root.releases);

	const releases: PackageRelease[] = [];
	for (const [version, filesValue] of Object.entries(rawReleases)) {
		const files = Array.isArray(filesValue) ? filesValue : [];
		let earliest: string | null = null;
		let sawFile = false;
		let allYanked = true;
		for (const fileValue of files) {
			const file = asRecord(fileValue);
			sawFile = true;
			if (file.yanked !== true) allYanked = false;
			const time = normalizeUploadTime(
				asString(file.upload_time_iso_8601) || asString(file.upload_time)
			);
			if (time && (!earliest || time < earliest)) earliest = time;
		}
		if (!sawFile || !earliest) continue;
		releases.push({
			version,
			uploadedAt: earliest,
			uploadedDate: earliest.slice(0, 10),
			yanked: allYanked
		});
	}
	releases.sort((a, b) => a.uploadedAt.localeCompare(b.uploadedAt));

	const projectUrls: Record<string, string> = {};
	for (const [label, url] of Object.entries(asRecord(info.project_urls))) {
		if (typeof url === 'string' && url.trim()) projectUrls[label] = url;
	}

	const latestUpload = releases.reduce<string | null>((latest, release) => {
		return !latest || release.uploadedAt > latest ? release.uploadedAt : latest;
	}, null);

	const license = asString(info.license_expression).trim() || asString(info.license).trim();

	return {
		name: asString(info.name) || normalizedName,
		normalizedName,
		version: asString(info.version),
		summary: asString(info.summary).trim(),
		license,
		requiresPython: asString(info.requires_python).trim(),
		projectUrls,
		homePage: asString(info.home_page).trim() || null,
		releases,
		releaseCount: releases.length,
		latestReleaseAt: latestUpload
	};
}

export async function fetchPackageMetadata(
	normalizedName: string,
	signal?: AbortSignal
): Promise<PackageMetadata> {
	const timeout = withTimeoutSignal(signal, 15_000);
	try {
		let response: Response;
		try {
			response = await fetch(`${PYPI_JSON_BASE}/${encodeURIComponent(normalizedName)}/json`, {
				headers: { Accept: 'application/json' },
				signal: timeout.signal
			});
		} catch (error) {
			if (signal?.aborted) {
				throw signal.reason instanceof Error ? signal.reason : createAbortError();
			}
			if (timeout.timedOut()) {
				throw new Error('The request to PyPI metadata timed out.', { cause: error });
			}
			throw new Error('Could not reach the PyPI JSON API.', { cause: error });
		}
		if (response.status === 404) throw new PackageNotFoundError(normalizedName);
		if (!response.ok) throw new Error(`PyPI metadata request failed (HTTP ${response.status}).`);
		const raw: unknown = await response.json();
		return mapPypiResponse(raw, normalizedName);
	} finally {
		timeout.cleanup();
	}
}

/** Releases with upload dates inside the inclusive range, oldest first. */
export function releasesInRange(releases: PackageRelease[], range: DateRange): PackageRelease[] {
	return releases.filter(
		(release) => release.uploadedDate >= range.start && release.uploadedDate <= range.end
	);
}
