import { expect, test } from '@playwright/test';
import { installMockApi } from './helpers/mock-api';

test.describe('landing page', () => {
	test('shows attribution, freshness, and the search experience', async ({ page }) => {
		await installMockApi(page);
		await page.goto('/');

		await expect(page.getByRole('heading', { level: 1 })).toContainText('Every package download');
		await expect(page.getByText('Data as of Dec 29, 2026')).toBeVisible();
		await expect(page.getByText('Coverage since Jan 22, 2016')).toBeVisible();
		await expect(
			page.getByText(/not affiliated with, sponsored by, or endorsed by ClickHouse/).first()
		).toBeVisible();
		await expect(page.getByRole('link', { name: 'ClickPy' }).first()).toBeVisible();
		// Analytics is opt-in at build time; the default test build must not load Plausible.
		await expect(page.locator('script[data-plausible]')).toHaveCount(0);
	});

	test('autocomplete selects the top result with Enter', async ({ page }) => {
		await installMockApi(page);
		await page.goto('/');

		await page.locator('#hero-package-search').fill('req');
		await expect(page.getByRole('option').first()).toContainText('requests');
		await page.locator('#hero-package-search').press('Enter');

		await expect(page).toHaveURL(/\/packages\/requests$/);
		await expect(page.getByRole('heading', { name: 'requests', level: 1 })).toBeVisible();
		await expect(page.getByText('requests mock summary').first()).toBeVisible();
	});

	test('about data dialog explains sources, non-affiliation, and good citizenship', async ({
		page
	}) => {
		await installMockApi(page);
		await page.goto('/');

		await page
			.getByRole('button', { name: /About data/ })
			.first()
			.click();
		const dialog = page.getByRole('dialog');
		await expect(dialog).toBeVisible();
		await expect(dialog).toContainText('ClickPy dataset');
		await expect(dialog).toContainText('not affiliated with, sponsored by, or endorsed');
		await expect(dialog).toContainText('Good citizenship');

		await dialog.getByRole('button', { name: 'Close dialog' }).click();
		await expect(dialog).toBeHidden();
	});
});

test.describe('package dashboard', () => {
	test('renders metadata, KPIs, charts, breakdowns, and the counting-change note', async ({
		page
	}) => {
		await installMockApi(page);
		await page.goto('/packages/requests');

		await expect(page.getByRole('heading', { name: 'requests', level: 1 })).toBeVisible();
		await expect(page.getByText('requests mock summary for end-to-end tests.')).toBeVisible();
		await expect(page.getByText('v2.34.2')).toBeVisible();
		await expect(page.getByText('Data as of Dec 29, 2026')).toBeVisible();
		await expect(page.getByText('10K').first()).toBeVisible();
		await expect(page.getByText('All-time', { exact: true })).toBeVisible();
		await expect(page.getByText('Python version', { exact: true })).toBeVisible();
		await expect(page.getByText('Operating system', { exact: true })).toBeVisible();
		await expect(page.getByText('Installer', { exact: true })).toBeVisible();
		await expect(page.getByText('File type', { exact: true })).toBeVisible();
		await expect(page.getByText('Package version', { exact: true })).toBeVisible();
		await expect(page.getByText('Country', { exact: true })).toBeVisible();
		await expect(page.getByText('Version adoption over time', { exact: true })).toBeVisible();
		await expect(page.getByText(/PyPI counting change \(2026-08-24\)/)).toBeVisible();
		await expect(page.locator('canvas').first()).toBeVisible();
		await expect.poll(async () => page.locator('canvas').count()).toBeGreaterThanOrEqual(8);
	});

	test('range, custom dates, scale, markers, top versions, map, and copy link update URL state', async ({
		page,
		context
	}) => {
		await context.grantPermissions(['clipboard-read', 'clipboard-write']);
		await installMockApi(page);
		await page.goto('/packages/requests');
		await expect.poll(async () => page.locator('canvas').count()).toBeGreaterThanOrEqual(8);

		await page.getByRole('button', { name: '3Y', exact: true }).click();
		await expect(page).toHaveURL(/range=3y/);

		await page.getByRole('button', { name: 'Custom', exact: true }).click();
		await expect(page.locator('#custom-from')).toBeVisible();
		await page.locator('#custom-from').fill('2024-01-01');
		await page.locator('#custom-from').dispatchEvent('change');
		await expect(page).toHaveURL(/range=custom/);
		await page.locator('#custom-to').fill('2024-06-30');
		await page.locator('#custom-to').dispatchEvent('change');
		await expect(page).toHaveURL(/from=2024-01-01/);
		await expect(page).toHaveURL(/to=2024-06-30/);

		await page.getByRole('button', { name: 'Log', exact: true }).click();
		await expect(page).toHaveURL(/scale=log/);

		await page.getByRole('button', { name: 'Release markers on' }).click();
		await expect(page).toHaveURL(/markers=0/);

		await page.getByRole('button', { name: 'Top 5', exact: true }).click();
		await expect(page).toHaveURL(/versions=5/);

		await page.getByRole('button', { name: 'Map', exact: true }).click();
		await expect(page).toHaveURL(/country=map/);
		await expect
			.poll(async () => page.locator('[data-dimension="country"] canvas').count(), {
				timeout: 6000
			})
			.toBe(1);
		await expect(page.locator('.error-box')).toHaveCount(0);

		await page.getByRole('button', { name: 'Copy link' }).click();
		await expect(page.locator('.toast')).toContainText('Snapshot link copied');
		const clipboard = await page.evaluate(() => navigator.clipboard.readText());
		expect(clipboard).toContain('country=map');
		expect(clipboard).toContain('versions=5');
	});

	test('invalid custom date ranges explain the problem instead of navigating', async ({ page }) => {
		await installMockApi(page);
		await page.goto('/packages/requests?range=custom&from=2024-01-01&to=2024-06-30');

		await page.locator('#custom-from').fill('2024-08-01');
		await page.locator('#custom-from').dispatchEvent('change');
		await expect(page.getByRole('alert')).toContainText(
			'Start date must be on or before end date.'
		);
		await expect(page).toHaveURL(/from=2024-01-01/);
	});

	test('comparison adds packages, toggles indexed mode, shows a table, and removes packages', async ({
		page
	}) => {
		await installMockApi(page);
		await page.goto('/packages/requests');
		await expect.poll(async () => page.locator('canvas').count()).toBeGreaterThanOrEqual(8);

		await page.locator('#compare-package-search').fill('numpy');
		await expect(page.getByRole('option').first()).toContainText('numpy');
		await page.getByRole('option').first().click();

		await expect(page).toHaveURL(/cmp=numpy/);
		await expect(page.getByRole('table')).toBeVisible();
		await expect(page.getByRole('table').getByText('numpy', { exact: true })).toBeVisible();

		await page.getByRole('button', { name: 'Indexed = 100', exact: true }).click();
		await expect(page).toHaveURL(/cmpMode=indexed/);
		await expect(page.getByRole('button', { name: 'Indexed = 100', exact: true })).toHaveAttribute(
			'aria-pressed',
			'true'
		);

		await page.getByRole('button', { name: 'Remove numpy from comparison' }).first().click();
		await expect(page).not.toHaveURL(/cmp=numpy/);
		await expect(page.getByRole('table')).toHaveCount(0);
	});

	test('shareable snapshot URL restores controls, custom range, and comparison', async ({
		page
	}) => {
		await installMockApi(page);
		await page.goto(
			'/packages/requests?range=custom&from=2024-01-01&to=2024-06-30&granularity=week&scale=log&markers=0&versions=5&cmp=numpy&cmpMode=indexed&country=map'
		);

		await expect(page.getByRole('button', { name: 'Log', exact: true })).toHaveAttribute(
			'aria-pressed',
			'true'
		);
		await expect(page.getByRole('button', { name: 'Weekly', exact: true })).toHaveAttribute(
			'aria-pressed',
			'true'
		);
		await expect(page.getByRole('button', { name: 'Indexed = 100', exact: true })).toHaveAttribute(
			'aria-pressed',
			'true'
		);
		await expect(page.getByRole('button', { name: 'Top 5', exact: true })).toHaveAttribute(
			'aria-pressed',
			'true'
		);
		await expect(page.locator('#custom-from')).toHaveValue('2024-01-01');
		await expect(page.locator('#custom-to')).toHaveValue('2024-06-30');
		await expect(page.getByRole('table')).toBeVisible();
		// Release marker toggle is hidden while comparing.
		await expect(page.getByRole('button', { name: 'Release markers off' })).toHaveCount(0);
	});

	test('theme toggle persists across reload', async ({ page }) => {
		await installMockApi(page);
		await page.goto('/');

		await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
		await page.getByRole('button', { name: 'Switch to light theme' }).click();
		await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
		await page.reload();
		await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
		await expect(page.getByRole('button', { name: 'Switch to dark theme' })).toBeVisible();
	});

	test('shows a friendly error with retry when the shared endpoint is unavailable', async ({
		page
	}) => {
		let failure = true;
		await installMockApi(page, { failFreshness: () => failure });
		await page.goto('/packages/requests');

		await expect(page.getByRole('alert')).toContainText("Couldn't reach");
		await expect(page.getByRole('alert')).toContainText('shared community infrastructure');
		failure = false;
		await page.getByRole('button', { name: 'Retry' }).click();
		await expect(page.getByRole('heading', { name: 'requests', level: 1 })).toBeVisible();
		await expect.poll(async () => page.locator('canvas').count()).toBeGreaterThanOrEqual(8);
	});

	test('handles unknown and invalid package names', async ({ page }) => {
		await installMockApi(page);
		await page.goto('/packages/zzzz-missing');
		await expect(page.getByRole('heading', { name: 'Package not found' })).toBeVisible();
		await expect(page.getByText('zzzz-missing').first()).toBeVisible();

		await page.goto('/packages/bad%20name!');
		await expect(
			page.getByRole('heading', { name: "That isn't a valid package name" })
		).toBeVisible();
	});
});
