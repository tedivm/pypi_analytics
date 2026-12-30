import { describe, expect, it } from 'vitest';
import {
	buildTimeSeriesMatrix,
	buildVersionAdoptionData,
	indexSeriesValues,
	topWithOther
} from './aggregate';

describe('topWithOther', () => {
	it('keeps top rows and folds the tail into Other', () => {
		const rows = [
			{ label: 'a', downloads: 10 },
			{ label: 'b', downloads: 30 },
			{ label: 'c', downloads: 20 },
			{ label: 'd', downloads: 5 }
		];
		expect(topWithOther(rows, 2)).toEqual([
			{ label: 'b', downloads: 30 },
			{ label: 'c', downloads: 20 },
			{ label: 'Other', downloads: 15 }
		]);
	});

	it('uses the true total for Other when supplied', () => {
		const rows = [
			{ label: 'a', downloads: 100 },
			{ label: 'b', downloads: 50 }
		];
		expect(topWithOther(rows, 1, 180)).toEqual([
			{ label: 'a', downloads: 100 },
			{ label: 'Other', downloads: 80 }
		]);
	});

	it('omits Other when nothing remains', () => {
		expect(topWithOther([{ label: 'a', downloads: 5 }], 5)).toEqual([{ label: 'a', downloads: 5 }]);
	});
});

describe('buildTimeSeriesMatrix', () => {
	it('aligns multiple projects onto sorted buckets', () => {
		const matrix = buildTimeSeriesMatrix(
			[
				{ bucket: '2026-01-02', project: 'a', downloads: 2 },
				{ bucket: '2026-01-01', project: 'a', downloads: 1 },
				{ bucket: '2026-01-02', project: 'b', downloads: 5 }
			],
			['a', 'b']
		);
		expect(matrix.buckets).toEqual(['2026-01-01', '2026-01-02']);
		expect(matrix.series).toEqual([
			{ name: 'a', values: [1, 2] },
			{ name: 'b', values: [0, 5] }
		]);
	});
});

describe('indexSeriesValues', () => {
	it('rebases a series to 100 at its first value', () => {
		expect(indexSeriesValues([10, 20, 5])).toEqual([100, 200, 50]);
	});

	it('returns zeros when the base is zero', () => {
		expect(indexSeriesValues([0, 5, 10])).toEqual([0, 0, 0]);
	});
});

describe('buildVersionAdoptionData', () => {
	it('builds per-version series and an Other band', () => {
		const data = buildVersionAdoptionData(
			[
				{ bucket: '2026-01-01', version: '2.0', downloads: 60 },
				{ bucket: '2026-01-01', version: '1.0', downloads: 30 },
				{ bucket: '2026-01-02', version: '2.0', downloads: 80 }
			],
			[
				{ bucket: '2026-01-01', downloads: 100 },
				{ bucket: '2026-01-02', downloads: 100 }
			]
		);
		expect(data.buckets).toEqual(['2026-01-01', '2026-01-02']);
		expect(data.series).toEqual([
			{ name: '2.0', values: [60, 80], isOther: false },
			{ name: '1.0', values: [30, 0], isOther: false },
			{ name: 'Other', values: [10, 20], isOther: true }
		]);
	});

	it('handles empty data', () => {
		expect(buildVersionAdoptionData([], [])).toEqual({ buckets: [], series: [] });
	});
});
