import type { Page, Route } from '@playwright/test';

export interface MockApiOptions {
	failFreshness?: () => boolean;
	failAllClickHouse?: () => boolean;
}

function clickHouseBuckets(sql: string): string[] {
	if (sql.includes('toStartOfMonth(')) return ['2026-10-01', '2026-11-01', '2026-12-01'];
	if (sql.includes('toMonday(')) return ['2026-12-07', '2026-12-14', '2026-12-21'];
	return ['2026-12-27', '2026-12-28', '2026-12-29'];
}

function clickHouseResponse(
	sql: string,
	params: URLSearchParams,
	options: MockApiOptions
): { status: number; body: unknown } {
	if (options.failAllClickHouse?.()) {
		return {
			status: 503,
			body: { exception: 'Code: 999. DB::Exception: simulated outage' }
		};
	}

	if (sql.includes('pypi_downloads_max_min')) {
		if (options.failFreshness?.()) {
			return {
				status: 503,
				body: { exception: 'Code: 999. DB::Exception: simulated freshness outage' }
			};
		}
		return { status: 200, body: { data: [{ earliest: '2016-01-22', latest: '2026-12-29' }] } };
	}

	if (sql.includes('positionCaseInsensitive')) {
		const query = (params.get('param_q') ?? '').toLowerCase();
		const results: { project: string; downloads: string }[] = [];
		if (query.includes('req')) {
			results.push(
				{ project: 'requests', downloads: '1000000' },
				{ project: 'requests-oauthlib', downloads: '500000' }
			);
		}
		if (query.includes('num')) {
			results.push(
				{ project: 'numpy', downloads: '900000' },
				{ project: 'numpy-financial', downloads: '100000' }
			);
		}
		if (query.includes('pand')) {
			results.push({ project: 'pandas', downloads: '800000' });
		}
		return { status: 200, body: { data: results } };
	}

	if (sql.includes('FROM pypi.countries')) {
		return {
			status: 200,
			body: {
				data: [
					{ code: 'US', name: 'United States' },
					{ code: 'DE', name: 'Germany' },
					{ code: 'GB', name: 'United Kingdom' }
				]
			}
		};
	}

	if (sql.includes('AS last_day')) {
		const pkg = params.get('param_pkg') ?? '';
		if (pkg.startsWith('zzzz')) {
			return {
				status: 200,
				body: {
					data: [
						{
							last_day: '0',
							last_7d: '0',
							last_30d: '0',
							all_time: '0',
							range_total: '0',
							previous_total: '0'
						}
					]
				}
			};
		}
		return {
			status: 200,
			body: {
				data: [
					{
						last_day: '10000',
						last_7d: '70000',
						last_30d: '300000',
						all_time: '1000000',
						range_total: '500000',
						previous_total: '400000'
					}
				]
			}
		};
	}

	if (sql.includes('AS bucket, project, sum(count) AS downloads')) {
		const packages: string[] = [];
		for (let index = 0; index < 4; index += 1) {
			const pkg = params.get(`param_pkg${index}`);
			if (pkg) packages.push(pkg);
		}
		const buckets = clickHouseBuckets(sql);
		const rows: { bucket: string; project: string; downloads: string }[] = [];
		packages.forEach((project, packageIndex) => {
			buckets.forEach((bucket, bucketIndex) => {
				const downloads = (packageIndex + 1) * (bucketIndex + 1) * 1000;
				rows.push({ bucket, project, downloads: String(downloads) });
			});
		});
		return { status: 200, body: { data: rows } };
	}

	if (sql.includes('AND version IN (')) {
		const buckets = clickHouseBuckets(sql);
		const rows: { bucket: string; version: string; downloads: string }[] = [];
		for (const bucket of buckets) {
			rows.push(
				{ bucket, version: '2.1.0', downloads: '6000' },
				{ bucket, version: '2.0.0', downloads: '2500' },
				{ bucket, version: '1.0.0', downloads: '800' }
			);
		}
		return { status: 200, body: { data: rows } };
	}

	if (sql.includes('AS bucket, sum(count) AS downloads')) {
		const buckets = clickHouseBuckets(sql);
		return {
			status: 200,
			body: {
				data: buckets.map((bucket, index) => ({
					bucket,
					downloads: String((index + 1) * 5000)
				}))
			}
		};
	}

	if (sql.includes('AS label, sum(count) AS downloads')) {
		let rows: { label: string; downloads: string }[] = [];
		if (sql.includes('by_python')) {
			rows = [
				{ label: '3.12', downloads: '600' },
				{ label: '3.11', downloads: '300' },
				{ label: '', downloads: '100' }
			];
		} else if (sql.includes('by_system')) {
			rows = [
				{ label: 'Linux', downloads: '700' },
				{ label: 'Windows', downloads: '200' },
				{ label: 'Darwin', downloads: '100' }
			];
		} else if (sql.includes('installer AS label')) {
			rows = [
				{ label: 'pip', downloads: '800' },
				{ label: 'uv', downloads: '150' },
				{ label: 'poetry', downloads: '50' }
			];
		} else if (sql.includes('type AS label')) {
			rows = [
				{ label: 'bdist_wheel', downloads: '900' },
				{ label: 'sdist', downloads: '100' }
			];
		} else if (sql.includes('by_version')) {
			rows = [
				{ label: '2.1.0', downloads: '700' },
				{ label: '2.0.0', downloads: '300' }
			];
		} else if (sql.includes('by_country')) {
			rows = [
				{ label: 'US', downloads: '600' },
				{ label: 'DE', downloads: '250' },
				{ label: 'GB', downloads: '100' },
				{ label: '', downloads: '50' }
			];
		}
		return { status: 200, body: { data: rows } };
	}

	return { status: 200, body: { data: [] } };
}

function pypiResponse(packageName: string): { status: number; body: unknown } {
	if (!packageName || packageName.includes('zzzz')) {
		return { status: 404, body: { message: 'Not Found' } };
	}
	const version = packageName === 'numpy' ? '2.4.0' : '2.34.2';
	return {
		status: 200,
		body: {
			info: {
				name: packageName,
				version,
				summary: `${packageName} mock summary for end-to-end tests.`,
				license: 'MIT',
				requires_python: '>=3.10',
				project_urls: { Source: `https://example.com/${packageName}` }
			},
			releases: {
				'1.0.0': [{ upload_time_iso_8601: '2025-06-01T00:00:00Z', yanked: false }],
				'2.0.0': [{ upload_time_iso_8601: '2026-01-15T00:00:00Z', yanked: false }],
				'2.1.0': [{ upload_time_iso_8601: '2026-08-20T00:00:00Z', yanked: false }]
			}
		}
	};
}

async function fulfillJson(route: Route, status: number, body: unknown): Promise<void> {
	await route.fulfill({
		status,
		contentType: 'application/json',
		body: JSON.stringify(body)
	});
}

/** Intercept ClickHouse and PyPI requests so E2E tests stay deterministic and offline-safe. */
export async function installMockApi(page: Page, options: MockApiOptions = {}): Promise<void> {
	await page.route('https://sql-clickhouse.clickhouse.com/**', async (route) => {
		const request = route.request();
		const url = new URL(request.url());
		const sql = request.postData() ?? '';
		const response = clickHouseResponse(sql, url.searchParams, options);
		await fulfillJson(route, response.status, response.body);
	});

	await page.route('https://pypi.org/pypi/**', async (route) => {
		const url = new URL(route.request().url());
		const match = /^\/pypi\/([^/]+)\/json$/.exec(url.pathname);
		const packageName = match ? decodeURIComponent(match[1]) : '';
		const response = pypiResponse(packageName);
		await fulfillJson(route, response.status, response.body);
	});
}
