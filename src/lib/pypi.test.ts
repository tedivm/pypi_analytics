import { describe, expect, it } from 'vitest';
import { mapPypiResponse, releasesInRange } from './pypi';

const sample = {
	info: {
		name: 'Requests',
		version: '2.34.2',
		summary: 'Python HTTP for Humans.',
		license: 'Apache-2.0',
		requires_python: '>=3.10',
		home_page: null,
		project_urls: { Source: 'https://github.com/psf/requests', Empty: 42 }
	},
	releases: {
		'2.34.2': [
			{ upload_time_iso_8601: '2026-05-14T19:25:26.443000Z', yanked: false },
			{ upload_time_iso_8601: '2026-05-14T19:25:30.000000Z', yanked: false }
		],
		'2.34.0': [{ upload_time: '2026-05-11T19:29:49', yanked: false }],
		broken: [],
		'1.0.0': [{ upload_time_iso_8601: '2011-02-13T00:00:00Z', yanked: true }]
	}
};

describe('PyPI metadata mapping', () => {
	it('maps info and releases', () => {
		const mapped = mapPypiResponse(sample, 'requests');
		expect(mapped.name).toBe('Requests');
		expect(mapped.normalizedName).toBe('requests');
		expect(mapped.version).toBe('2.34.2');
		expect(mapped.summary).toBe('Python HTTP for Humans.');
		expect(mapped.license).toBe('Apache-2.0');
		expect(mapped.requiresPython).toBe('>=3.10');
		expect(mapped.projectUrls).toEqual({ Source: 'https://github.com/psf/requests' });
		expect(mapped.homePage).toBeNull();
		expect(mapped.releaseCount).toBe(3);
		expect(mapped.releases.map((release) => release.version)).toEqual([
			'1.0.0',
			'2.34.0',
			'2.34.2'
		]);
		expect(mapped.releases[0].yanked).toBe(true);
		expect(mapped.releases[2].uploadedDate).toBe('2026-05-14');
		expect(mapped.latestReleaseAt).toBe('2026-05-14T19:25:26.443000Z');
	});

	it('handles missing fields', () => {
		const mapped = mapPypiResponse({}, 'mystery');
		expect(mapped.name).toBe('mystery');
		expect(mapped.releaseCount).toBe(0);
		expect(mapped.latestReleaseAt).toBeNull();
		expect(mapped.projectUrls).toEqual({});
	});

	it('filters releases by date range', () => {
		const mapped = mapPypiResponse(sample, 'requests');
		const inRange = releasesInRange(mapped.releases, {
			start: '2026-01-01',
			end: '2026-12-31'
		});
		expect(inRange.map((release) => release.version)).toEqual(['2.34.0', '2.34.2']);
	});
});
