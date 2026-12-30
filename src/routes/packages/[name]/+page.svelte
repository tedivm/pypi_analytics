<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import BreakdownPanel from '#lib/components/BreakdownPanel.svelte';
	import ComparisonSection from '#lib/components/ComparisonSection.svelte';
	import ErrorBox from '#lib/components/ErrorBox.svelte';
	import Icon from '#lib/components/Icon.svelte';
	import KpiGrid from '#lib/components/KpiGrid.svelte';
	import SearchCombobox from '#lib/components/SearchCombobox.svelte';
	import TimeSeriesChart from '#lib/components/TimeSeriesChart.svelte';
	import VersionAdoptionPanel from '#lib/components/VersionAdoptionPanel.svelte';
	import { clearCache } from '#lib/cache.js';
	import {
		COUNTING_CHANGE_DATE,
		COUNTING_CHANGE_TEXT,
		COUNTING_CHANGE_TITLE,
		GRANULARITIES,
		MAX_COMPARE_PACKAGES,
		MAX_OTHER_PACKAGES,
		RANGE_PRESETS,
		SITE_NAME
	} from '#lib/constants.js';
	import {
		coarsenGranularity,
		defaultGranularityForPreset,
		granularityLabel,
		isValidIsoDate,
		resolveRange,
		rangeDays
	} from '#lib/dates.js';
	import { useFreshness, useKpis, usePackageMetadata, useTimeSeries } from '#lib/data.svelte.js';
	import { formatChangePercent, formatCompact, formatIsoDate, formatNumber } from '#lib/format.js';
	import { isValidPackageName, normalizePackageName } from '#lib/names.js';
	import { PackageNotFoundError } from '#lib/pypi.js';
	import { queryClient } from '#lib/query-client.js';
	import { recentPackages } from '#lib/recent.svelte.js';
	import { toast } from '#lib/toast.svelte.js';
	import { parseUrlState, serializeUrlStateString } from '#lib/url-state.js';
	import type {
		BreakdownDimension,
		ComparisonMode,
		CountryView,
		DateRange,
		Granularity,
		RangePreset,
		ViewState
	} from '#lib/types.js';

	const BREAKDOWN_ORDER: BreakdownDimension[] = [
		'python',
		'system',
		'installer',
		'filetype',
		'version',
		'country'
	];

	onMount(() => {
		recentPackages.load();
	});

	const rawParam = $derived(page.params.name ?? '');
	const packageName = $derived(normalizePackageName(rawParam));
	const nameValid = $derived(isValidPackageName(packageName));

	const view = $derived(parseUrlState(page.url.searchParams, packageName));
	const freshness = useFreshness();
	const bounds = $derived(freshness.data ?? null);
	const latest = $derived(bounds?.latest);
	const range = $derived<DateRange | null>(
		bounds ? resolveRange(view.range, bounds, { start: view.from, end: view.to }) : null
	);
	const rangeReady = $derived(range !== null);
	const fallbackRange: DateRange = { start: '2016-01-22', end: '2016-01-22' };
	const activeRange = $derived(range ?? fallbackRange);

	const comparisonPackages = $derived([packageName, ...view.compare]);
	const isComparing = $derived(view.compare.length > 0);
	const mainGranularity = $derived(
		coarsenGranularity(view.granularity, activeRange, comparisonPackages.length)
	);
	const versionGranularity = $derived(
		coarsenGranularity(view.granularity, activeRange, view.topVersions + 1)
	);

	const metadata = usePackageMetadata(
		() => packageName,
		() => nameValid
	);
	const kpis = useKpis(
		() => packageName,
		() => activeRange,
		() => latest,
		() => nameValid && rangeReady
	);
	const timeSeries = useTimeSeries(
		() => comparisonPackages,
		() => activeRange,
		() => mainGranularity.granularity,
		() => nameValid && rangeReady
	);

	type PageState =
		'invalid' | 'loading-freshness' | 'freshness-error' | 'checking' | 'not-found' | 'dashboard';

	let pageState = $state<PageState>('loading-freshness');
	$effect(() => {
		const valid = nameValid;
		const freshPending = freshness.isPending;
		const freshError = freshness.isError;
		const hasBounds = bounds !== null;
		const metaMissing = metadata.error instanceof PackageNotFoundError;
		const kpiPending = kpis.isPending;
		const kpiSuccess = kpis.isSuccess;
		const allTime = kpis.data?.allTime ?? 0;
		const ready = rangeReady;
		if (!valid) pageState = 'invalid';
		else if (freshPending) pageState = 'loading-freshness';
		else if (freshError && !hasBounds) pageState = 'freshness-error';
		else if (metaMissing && kpiPending) pageState = 'checking';
		else if (ready && metaMissing && kpiSuccess && allTime === 0) pageState = 'not-found';
		else pageState = 'dashboard';
	});

	const displayName = $derived(metadata.data?.name ?? packageName);

	let lastRecorded = '';
	$effect(() => {
		const name = packageName;
		if (!nameValid) return;
		const display = metadata.data?.name ?? name;
		const known = Boolean(metadata.data) || (kpis.data?.allTime ?? 0) > 0;
		if (!known) return;
		const key = `${name}:${display}`;
		if (lastRecorded === key) return;
		lastRecorded = key;
		recentPackages.add(name, display);
	});

	let dateError = $state<string | null>(null);
	let customFrom = $state('');
	let customTo = $state('');

	$effect(() => {
		if (view.range === 'custom' && view.from && view.to) {
			customFrom = view.from;
			customTo = view.to;
		} else if (range) {
			customFrom = range.start;
			customTo = range.end;
		}
	});

	function navigateView(next: ViewState, replace = true): void {
		if (!nameValid) return;
		const href = resolve('/packages/[name]', { name: packageName }) + serializeUrlStateString(next);
		void goto(href, { replace, reset: false });
	}

	function selectPreset(preset: RangePreset): void {
		dateError = null;
		const currentRange = range ?? activeRange;
		if (preset === 'custom') {
			const from = view.range === 'custom' && view.from ? view.from : currentRange.start;
			const to = view.range === 'custom' && view.to ? view.to : currentRange.end;
			const customRange = bounds
				? resolveRange('custom', bounds, { start: from, end: to })
				: { start: from, end: to };
			navigateView({
				...view,
				range: 'custom',
				from: customRange.start,
				to: customRange.end,
				granularity: defaultGranularityForPreset('custom', customRange)
			});
		} else {
			navigateView({
				...view,
				range: preset,
				from: undefined,
				to: undefined,
				granularity: defaultGranularityForPreset(preset)
			});
		}
	}

	function handleCustomDate(which: 'from' | 'to', value: string): void {
		if (which === 'from') customFrom = value;
		else customTo = value;
		const from = customFrom;
		const to = customTo;
		if (!isValidIsoDate(from) || !isValidIsoDate(to)) {
			dateError = 'Enter valid dates (YYYY-MM-DD).';
			return;
		}
		if (from > to) {
			dateError = 'Start date must be on or before end date.';
			return;
		}
		if (bounds && (from < bounds.earliest || to > bounds.latest)) {
			dateError = `Dates must be between ${bounds.earliest} and ${bounds.latest}.`;
			return;
		}
		dateError = null;
		navigateView({
			...view,
			range: 'custom',
			from,
			to,
			granularity: defaultGranularityForPreset('custom', { start: from, end: to })
		});
	}

	function setGranularity(granularity: Granularity): void {
		navigateView({ ...view, granularity });
	}

	function setScale(scale: 'linear' | 'log'): void {
		navigateView({ ...view, scale });
	}

	function setComparisonMode(comparisonMode: ComparisonMode): void {
		navigateView({ ...view, comparisonMode });
	}

	function setCountryView(countryView: CountryView): void {
		navigateView({ ...view, countryView });
	}

	function toggleMarkers(): void {
		navigateView({ ...view, markers: !view.markers });
	}

	function setTopVersions(topVersions: number): void {
		navigateView({ ...view, topVersions });
	}

	function addCompare(name: string): void {
		if (name === packageName) {
			toast.show(`${name} is already the primary package.`);
			return;
		}
		if (view.compare.includes(name)) {
			toast.show(`${name} is already in the comparison.`);
			return;
		}
		if (view.compare.length >= MAX_OTHER_PACKAGES) {
			toast.show(`You can compare up to ${MAX_COMPARE_PACKAGES} packages.`);
			return;
		}
		navigateView({ ...view, compare: [...view.compare, name] }, false);
	}

	function removeCompare(name: string): void {
		navigateView({ ...view, compare: view.compare.filter((pkg) => pkg !== name) }, false);
	}

	async function copyLink(): Promise<void> {
		try {
			await navigator.clipboard.writeText(window.location.href);
			toast.show('Snapshot link copied');
		} catch {
			toast.show('Could not access the clipboard — copy the URL from your address bar.');
		}
	}

	let refreshing = $state(false);
	async function refreshData(): Promise<void> {
		if (refreshing) return;
		refreshing = true;
		try {
			await clearCache();
			await queryClient.invalidateQueries();
			toast.show('Latest data requested');
		} finally {
			refreshing = false;
		}
	}

	const projectUrls = $derived.by<[string, string][]>(() => {
		const urls = metadata.data?.projectUrls;
		if (!urls) return [];
		return Object.entries(urls)
			.filter((entry): entry is [string, string] => /^https?:\/\//.test(String(entry[1])))
			.slice(0, 3);
	});
</script>

<svelte:head>
	<title>{displayName || 'Package'} — {SITE_NAME}</title>
</svelte:head>

{#if pageState === 'invalid'}
	<section class="container-page py-16">
		<div class="panel mx-auto max-w-2xl p-6 sm:p-8">
			<h1 class="text-2xl font-bold text-[var(--text-strong)]">That isn't a valid package name</h1>
			<p class="mt-2 text-sm leading-relaxed text-[var(--muted)]">
				PyPI names use letters, digits, hyphens, underscores, and dots. They're normalized to
				lowercase with runs of separators collapsed into a single hyphen (PEP 503).
			</p>
			<div class="mt-5">
				<SearchCombobox inputId="invalid-package-search" placeholder="Search a PyPI package…" />
			</div>
			<div class="mt-4">
				<a class="btn btn-sm" href={resolve('/')}>Back to search</a>
			</div>
		</div>
	</section>
{:else if pageState === 'loading-freshness'}
	<section class="container-page package-hero">
		<h1 class="sr-only">Loading package analytics for {packageName}</h1>
		<div class="skeleton h-4 w-28"></div>
		<div class="skeleton mt-4 h-11 w-72 max-w-full"></div>
		<div class="skeleton mt-4 h-4 w-full max-w-xl"></div>
		<div class="skeleton mt-2 h-4 w-2/3 max-w-md"></div>
		<div class="kpi-grid mt-8">
			{#each [0, 1, 2, 3, 4, 5] as index (index)}
				<div class="kpi-card">
					<div class="skeleton h-3 w-20"></div>
					<div class="skeleton mt-3 h-7 w-24"></div>
				</div>
			{/each}
		</div>
		<div class="panel mt-4 p-5">
			<div class="skeleton h-full min-h-[360px] w-full"></div>
		</div>
		<p class="mt-3 text-sm text-[var(--muted)]">
			Connecting to ClickHouse's public ClickPy dataset…
		</p>
	</section>
{:else if pageState === 'freshness-error'}
	<section class="container-page py-16">
		<h1 class="sr-only">Unable to load package analytics for {packageName}</h1>
		<div class="mx-auto max-w-2xl">
			<ErrorBox
				title="Couldn't reach the ClickPy download dataset"
				message={freshness.error instanceof Error
					? freshness.error.message
					: 'The freshness check failed.'}
				onRetry={() => freshness.refetch()}
			/>
		</div>
	</section>
{:else if pageState === 'checking'}
	<section class="container-page package-hero">
		<h1 class="sr-only">Checking package {packageName}</h1>
		<div class="skeleton h-4 w-28"></div>
		<div class="skeleton mt-4 h-11 w-72 max-w-full"></div>
		<p class="mt-4 text-sm text-[var(--muted)]">
			Checking whether <span class="mono">{packageName}</span> exists…
		</p>
	</section>
{:else if pageState === 'not-found'}
	<section class="container-page py-16">
		<div class="panel mx-auto max-w-2xl p-6 sm:p-8">
			<span class="badge">404</span>
			<h1 class="mt-3 text-2xl font-bold text-[var(--text-strong)]">Package not found</h1>
			<p class="mt-2 text-sm leading-relaxed text-[var(--muted)]">
				We couldn't find <span class="mono font-semibold text-[var(--text)]">{packageName}</span> on PyPI
				or in the ClickPy download dataset. Check the spelling or search for another package.
			</p>
			<div class="mt-5">
				<SearchCombobox inputId="not-found-package-search" placeholder="Search a PyPI package…" />
			</div>
			<div class="mt-4">
				<a class="btn btn-sm" href={resolve('/')}>Back to search</a>
			</div>
		</div>
	</section>
{:else}
	<section class="container-page package-hero">
		<div class="flex flex-wrap items-start justify-between gap-4">
			<div class="min-w-0 flex-1">
				<div class="flex flex-wrap items-center gap-2">
					<span class="badge badge-accent">
						<Icon name="chart" size={13} />
						Package report
					</span>
					{#if metadata.data?.name && metadata.data.name.toLowerCase() !== packageName}
						<span class="badge mono">{packageName}</span>
					{/if}
				</div>
				<h1 class="package-title mt-2">{displayName}</h1>
				{#if metadata.isPending}
					<div class="skeleton mt-3 h-4 w-full max-w-xl"></div>
					<div class="skeleton mt-2 h-4 w-2/3 max-w-md"></div>
				{:else if metadata.data?.summary}
					<p class="package-summary">{metadata.data.summary}</p>
				{/if}

				<div class="meta-row">
					{#if metadata.isPending}
						<span class="skeleton h-6 w-24 rounded-full"></span>
						<span class="skeleton h-6 w-20 rounded-full"></span>
					{:else if metadata.data}
						{#if metadata.data.version}
							<span class="badge mono">v{metadata.data.version}</span>
						{/if}
						{#if metadata.data.requiresPython}
							<span class="badge">Python {metadata.data.requiresPython}</span>
						{/if}
						{#if metadata.data.license}
							<span class="badge max-w-[220px] truncate" title={metadata.data.license}>
								{metadata.data.license}
							</span>
						{/if}
						{#if metadata.data.releaseCount > 0}
							<span class="badge">{metadata.data.releaseCount} releases</span>
						{/if}
						{#if metadata.data.latestReleaseAt}
							<span class="badge">
								Released {formatIsoDate(metadata.data.latestReleaseAt.slice(0, 10))}
							</span>
						{/if}
					{/if}
					{#if latest}
						<span class="badge badge-accent">
							<Icon name="clock" size={13} />
							Data as of {formatIsoDate(latest)}
						</span>
					{/if}
					<a
						class="badge"
						href="https://pypi.org/project/{packageName}/"
						target="_blank"
						rel="noopener noreferrer"
					>
						<Icon name="external" size={12} />
						PyPI project
					</a>
					{#each projectUrls as [label, url] (label)}
						<a class="badge" href={url} target="_blank" rel="noopener noreferrer">
							<Icon name="external" size={12} />
							{label}
						</a>
					{/each}
				</div>

				{#if metadata.isError && !(metadata.error instanceof PackageNotFoundError)}
					<div class="error-box mt-4">
						<div class="flex flex-wrap items-center gap-2">
							<Icon name="alert" size={15} />
							<span>
								<strong>PyPI metadata unavailable.</strong>
								{metadata.error instanceof Error
									? metadata.error.message
									: 'Could not load PyPI metadata.'} Download history is still shown.
							</span>
							<button type="button" class="btn btn-sm" onclick={() => metadata.refetch()}>
								Retry metadata
							</button>
						</div>
					</div>
				{:else if metadata.isError && metadata.error instanceof PackageNotFoundError}
					<div class="note-box mt-4">
						PyPI metadata wasn't found for this name, but ClickPy still has download history for it.
						The package may have been renamed or removed from PyPI.
					</div>
				{/if}
			</div>

			<div class="flex flex-wrap items-center gap-2">
				<button
					type="button"
					class="btn btn-primary"
					onclick={() => void copyLink()}
					title="Copy a shareable snapshot link for the current view"
				>
					<Icon name="copy" size={15} />
					Copy link
				</button>
				<button
					type="button"
					class="btn"
					onclick={() => void refreshData()}
					disabled={refreshing}
					title="Clear local cache and request the latest data"
				>
					<Icon name="refresh" size={15} className={refreshing ? 'animate-spin' : ''} />
					{refreshing ? 'Refreshing…' : 'Refresh'}
				</button>
			</div>
		</div>
	</section>

	<div class="container-page mt-6 grid gap-4">
		<KpiGrid
			data={kpis.data ?? null}
			pending={kpis.isPending}
			error={kpis.isError
				? kpis.error instanceof Error
					? kpis.error.message
					: 'KPI query failed.'
				: null}
			onRetry={() => void kpis.refetch()}
			metadataPending={metadata.isPending}
			latestVersion={metadata.data?.version}
			latestReleaseAt={metadata.data?.latestReleaseAt ?? null}
			releaseCount={metadata.data?.releaseCount}
		/>

		<div class="panel">
			<div class="panel-head">
				<div>
					<h2 class="panel-title">Download history</h2>
					<div class="panel-subtitle">
						{#if range}
							{comparisonPackages.join(' vs ')} · {formatIsoDate(range.start)} → {formatIsoDate(
								range.end
							)} · {rangeDays(range)} days · {granularityLabel(mainGranularity.granularity)} buckets
						{:else}
							Loading range…
						{/if}
					</div>
				</div>
				{#if kpis.data}
					<div class="hidden flex-wrap items-center justify-end gap-2 sm:flex">
						<span class="badge" title={formatNumber(kpis.data.rangeTotal)}>
							{formatCompact(kpis.data.rangeTotal)} in range
						</span>
						<span
							class="badge {kpis.data.changePercent !== null && kpis.data.changePercent >= 0
								? 'delta-up'
								: kpis.data.changePercent !== null
									? 'delta-down'
									: ''}"
							title="Range total compared with the prior period of equal length"
						>
							{formatChangePercent(kpis.data.changePercent)} vs prior
						</span>
					</div>
				{/if}
			</div>
			<div class="panel-body">
				<div class="controls-row">
					<div class="controls-group">
						<span class="text-[0.7rem] font-bold tracking-wide text-[var(--muted-2)] uppercase">
							Range
						</span>
						<div class="segmented" role="group" aria-label="Date range">
							{#each RANGE_PRESETS as preset (preset.value)}
								<button
									type="button"
									class="seg-btn"
									aria-pressed={view.range === preset.value}
									title={preset.title}
									onclick={() => selectPreset(preset.value)}
								>
									{preset.label}
								</button>
							{/each}
						</div>
					</div>

					<div class="controls-group">
						<span class="text-[0.7rem] font-bold tracking-wide text-[var(--muted-2)] uppercase">
							Buckets
						</span>
						<div class="segmented" role="group" aria-label="Granularity">
							{#each GRANULARITIES as granularity (granularity.value)}
								<button
									type="button"
									class="seg-btn"
									aria-pressed={view.granularity === granularity.value}
									onclick={() => setGranularity(granularity.value)}
								>
									{granularity.label}
								</button>
							{/each}
						</div>
					</div>

					<div class="controls-group">
						<span class="text-[0.7rem] font-bold tracking-wide text-[var(--muted-2)] uppercase">
							Scale
						</span>
						<div class="segmented" role="group" aria-label="Y axis scale">
							<button
								type="button"
								class="seg-btn"
								aria-pressed={view.scale === 'linear'}
								onclick={() => setScale('linear')}
							>
								Linear
							</button>
							<button
								type="button"
								class="seg-btn"
								aria-pressed={view.scale === 'log'}
								onclick={() => setScale('log')}
							>
								Log
							</button>
						</div>
					</div>

					{#if isComparing}
						<div class="controls-group">
							<span class="text-[0.7rem] font-bold tracking-wide text-[var(--muted-2)] uppercase">
								Compare mode
							</span>
							<div class="segmented" role="group" aria-label="Comparison mode">
								<button
									type="button"
									class="seg-btn"
									aria-pressed={view.comparisonMode === 'raw'}
									onclick={() => setComparisonMode('raw')}
								>
									Raw
								</button>
								<button
									type="button"
									class="seg-btn"
									aria-pressed={view.comparisonMode === 'indexed'}
									onclick={() => setComparisonMode('indexed')}
								>
									Indexed = 100
								</button>
							</div>
						</div>
					{:else}
						<button
							type="button"
							class="btn btn-sm"
							aria-pressed={view.markers}
							onclick={toggleMarkers}
							title="Toggle PyPI release markers on the chart"
						>
							<Icon name="calendar" size={14} />
							Release markers {view.markers ? 'on' : 'off'}
						</button>
					{/if}
				</div>

				{#if view.range === 'custom' && range}
					<div class="mt-3 flex flex-wrap items-end gap-3">
						<div>
							<label class="field-label" for="custom-from">From</label>
							<input
								id="custom-from"
								class="date-input"
								type="date"
								min={bounds?.earliest}
								max={bounds?.latest}
								value={customFrom}
								aria-invalid={dateError ? 'true' : undefined}
								aria-describedby={dateError
									? 'custom-date-error custom-date-hint'
									: 'custom-date-hint'}
								oninput={(event) => (customFrom = event.currentTarget.value)}
								onchange={(event) => handleCustomDate('from', event.currentTarget.value)}
							/>
						</div>
						<div>
							<label class="field-label" for="custom-to">To</label>
							<input
								id="custom-to"
								class="date-input"
								type="date"
								min={bounds?.earliest}
								max={bounds?.latest}
								value={customTo}
								aria-invalid={dateError ? 'true' : undefined}
								aria-describedby={dateError
									? 'custom-date-error custom-date-hint'
									: 'custom-date-hint'}
								oninput={(event) => (customTo = event.currentTarget.value)}
								onchange={(event) => handleCustomDate('to', event.currentTarget.value)}
							/>
						</div>
						<p class="hint max-w-md" id="custom-date-hint">
							Inclusive dates within {bounds?.earliest} – {bounds?.latest}. Default bucket size
							follows the range length.
						</p>
					</div>
				{/if}

				{#if dateError}
					<p class="mt-2 text-xs text-[var(--bad)]" id="custom-date-error" role="alert">
						{dateError}
					</p>
				{/if}

				{#if mainGranularity.adjusted}
					<div class="note-box mt-3">
						Showing <strong>{granularityLabel(mainGranularity.granularity)}</strong> buckets instead
						of {granularityLabel(view.granularity)} to keep this query within ClickHouse's public demo
						row limit.
					</div>
				{/if}

				<div class="mt-3">
					{#if timeSeries.isError}
						<ErrorBox
							title="Couldn't load download history"
							message={timeSeries.error instanceof Error
								? timeSeries.error.message
								: 'The download history query failed.'}
							onRetry={() => void timeSeries.refetch()}
						/>
					{:else if timeSeries.isPending}
						<div class="skeleton" style="height: 360px;"></div>
					{:else if (timeSeries.data?.length ?? 0) === 0}
						<div class="note-box">
							No downloads were recorded for {packageName} in this date range.
						</div>
					{:else}
						<TimeSeriesChart
							packages={comparisonPackages}
							rows={timeSeries.data ?? []}
							range={activeRange}
							granularity={mainGranularity.granularity}
							scale={view.scale}
							markers={view.markers}
							comparisonMode={view.comparisonMode}
							releases={metadata.data?.releases ?? []}
						/>
					{/if}
				</div>

				{#if view.scale === 'log'}
					<p class="mt-2 text-[0.72rem] text-[var(--muted-2)]">
						Log scale omits zero-valued buckets.
					</p>
				{/if}

				{#if range && range.end >= COUNTING_CHANGE_DATE}
					<div class="warning-box mt-3" role="note" aria-labelledby="counting-change-title">
						<span class="warning-box-icon">
							<Icon name="alert" size={16} />
						</span>
						<div>
							<div class="warning-box-title" id="counting-change-title">
								{COUNTING_CHANGE_TITLE} ({COUNTING_CHANGE_DATE})
							</div>
							<p class="warning-box-text">{COUNTING_CHANGE_TEXT}</p>
						</div>
					</div>
				{/if}

				{#if isComparing}
					<p class="mt-3 text-[0.74rem] text-[var(--muted-2)]">
						Breakdowns and version adoption below reflect the primary package
						<span class="mono">{packageName}</span>. Release markers are hidden while comparing.
					</p>
				{/if}
			</div>
		</div>

		<ComparisonSection
			packages={comparisonPackages}
			primary={packageName}
			range={activeRange}
			{latest}
			enabled={rangeReady && nameValid}
			onAdd={addCompare}
			onRemove={removeCompare}
		/>

		<div class="breakdown-grid">
			{#each BREAKDOWN_ORDER as dimension (dimension)}
				<BreakdownPanel
					{dimension}
					pkg={packageName}
					range={activeRange}
					total={kpis.data?.rangeTotal}
					countryView={view.countryView}
					onCountryViewChange={setCountryView}
				/>
			{/each}
		</div>

		<VersionAdoptionPanel
			pkg={packageName}
			range={activeRange}
			granularity={versionGranularity.granularity}
			topN={view.topVersions}
			onTopNChange={setTopVersions}
			enabled={rangeReady && nameValid}
		/>
	</div>
{/if}
