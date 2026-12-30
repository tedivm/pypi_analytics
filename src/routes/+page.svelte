<script lang="ts">
	import { onMount } from 'svelte';
	import { browser } from '$app/env';
	import { resolve } from '$app/paths';
	import SearchCombobox from '#lib/components/SearchCombobox.svelte';
	import Icon from '#lib/components/Icon.svelte';
	import { recentPackages } from '#lib/recent.svelte.js';
	import { useFreshness } from '#lib/data.svelte.js';
	import { formatIsoDate } from '#lib/format.js';
	import {
		ATTRIBUTION_DATA,
		ATTRIBUTION_INDEPENDENT,
		CLICKHOUSE_URL,
		CLICKPY_URL,
		COUNTING_CHANGE_DATE,
		PYPI_URL
	} from '#lib/constants.js';

	onMount(() => {
		recentPackages.load();
	});

	// Do not query ClickHouse during prerendering; hydrate and fetch on the client instead.
	const freshness = useFreshness(() => browser);
	const latest = $derived(freshness.data?.latest);
	const earliest = $derived(freshness.data?.earliest);

	const examples = ['requests', 'numpy', 'pandas', 'django', 'fastapi', 'polars'];

	const features = [
		{
			icon: 'layers' as const,
			title: 'Full history since 2016',
			text: 'Go far beyond the usual 180-day window. Daily, weekly, or monthly views across the entire ClickPy dataset.'
		},
		{
			icon: 'globe' as const,
			title: 'Six breakdown dimensions',
			text: 'Python version, operating system, installer, file type, package version, and country — with bars and a world map.'
		},
		{
			icon: 'compare' as const,
			title: 'Compare up to four packages',
			text: 'Overlay download curves in raw counts or indexed to 100 at the start of the range, with a side-by-side table.'
		},
		{
			icon: 'trend' as const,
			title: 'Version adoption over time',
			text: 'A stacked area chart of the top versions plus an Other band, so migrations and regressions are easy to spot.'
		},
		{
			icon: 'calendar' as const,
			title: 'Custom ranges & log scale',
			text: 'Pick any date window inside the dataset, switch between linear and log scale, and mark PyPI release dates.'
		},
		{
			icon: 'copy' as const,
			title: 'Shareable snapshot links',
			text: 'Copy a link that captures packages, range, granularity, comparison mode, and view controls. It reopens live data.'
		}
	];
</script>

<svelte:head>
	<title>PyPI Analytics — Package download intelligence since 2016</title>
</svelte:head>

<section class="hero">
	<div class="container-page">
		<span class="hero-kicker">
			<Icon name="database" size={14} />
			PyPI downloads, in full view
		</span>
		<h1 class="hero-title">
			Every package download,<br />
			<span class="hero-title-accent">from 2016 to today.</span>
		</h1>
		<p class="hero-sub">
			Explore full-history download trends for any Python package, break them down six ways, compare
			packages side by side, and watch versions rise and fall — all in a fast static site with no
			backend.
		</p>
		<div class="hero-search">
			<SearchCombobox
				inputId="hero-package-search"
				placeholder="Search a PyPI package — try requests, numpy, or polars"
			/>
			<div class="mt-3 flex flex-wrap items-center gap-2 text-sm">
				<span class="text-[0.76rem] text-[var(--muted-2)]">Try:</span>
				{#each examples as example (example)}
					<a
						class="recent-link mono"
						href={resolve('/packages/[name]', { name: example })}
						onclick={() => recentPackages.add(example)}
					>
						{example}
					</a>
				{/each}
			</div>
		</div>

		<div class="mt-7 flex flex-wrap items-center gap-2.5">
			<span class="badge badge-accent">
				<Icon name="clock" size={13} />
				{#if latest}
					Data as of {formatIsoDate(latest)}
				{:else if freshness.isError}
					Data temporarily unavailable
				{:else}
					Checking latest data…
				{/if}
			</span>
			{#if earliest}
				<span class="badge">Coverage since {formatIsoDate(earliest)}</span>
			{/if}
			<span class="badge">Updated daily · cached locally</span>
		</div>

		{#if freshness.isError && !latest}
			<div class="error-box mt-4 max-w-2xl">
				We couldn't reach ClickHouse's public ClickPy endpoint just now. It's shared community
				infrastructure and may be temporarily busy.
				<button type="button" class="btn btn-sm ml-2" onclick={() => freshness.refetch()}>
					Retry
				</button>
			</div>
		{/if}
	</div>
</section>

<section class="container-page pb-4">
	{#if recentPackages.items.length > 0}
		<div class="panel p-4 sm:p-5">
			<div class="flex items-center justify-between gap-3">
				<div>
					<div class="panel-title">Recently viewed</div>
					<div class="panel-subtitle">Stored only in this browser.</div>
				</div>
				<button type="button" class="btn btn-ghost btn-sm" onclick={() => recentPackages.clear()}>
					Clear
				</button>
			</div>
			<div class="recent-list">
				{#each recentPackages.items as entry (entry.name)}
					<a class="recent-link" href={resolve('/packages/[name]', { name: entry.name })}>
						<span class="mono">{entry.name}</span>
					</a>
				{/each}
			</div>
		</div>
	{/if}
</section>

<section class="container-page py-8">
	<div class="section-heading">
		<div>
			<h2 class="section-title">Built for exploring, not just glancing</h2>
			<p class="section-sub">Everything a package maintainer or curious engineer wants to know.</p>
		</div>
	</div>
	<div class="feature-grid">
		{#each features as feature (feature.title)}
			<article class="feature-card">
				<div class="feature-icon">
					<Icon name={feature.icon} size={18} />
				</div>
				<h3 class="feature-title">{feature.title}</h3>
				<p class="feature-text">{feature.text}</p>
			</article>
		{/each}
	</div>
</section>

<section class="container-page pb-10">
	<div class="panel p-5 sm:p-6">
		<div class="flex flex-wrap items-start justify-between gap-4">
			<div class="max-w-3xl">
				<div class="flex items-center gap-2">
					<Icon name="info" size={17} />
					<h2 class="section-title">About this data</h2>
				</div>
				<p class="mt-2 text-sm leading-relaxed text-[var(--muted)]">{ATTRIBUTION_DATA}</p>
				<p class="mt-2 text-sm leading-relaxed font-medium text-[var(--text)]">
					{ATTRIBUTION_INDEPENDENT}
				</p>
				<div class="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm">
					<a class="link" href={CLICKPY_URL} target="_blank" rel="noopener noreferrer">ClickPy</a>
					<a class="link" href={CLICKHOUSE_URL} target="_blank" rel="noopener noreferrer">
						ClickHouse
					</a>
					<a class="link" href={PYPI_URL} target="_blank" rel="noopener noreferrer">PyPI</a>
				</div>
			</div>
			<div class="note-box max-w-sm">
				<strong>Good citizen by design.</strong> Results are cached in your browser, identical
				requests are deduplicated, search is debounced, and at most three read-only queries run at
				once. The
				{COUNTING_CHANGE_DATE} counting change is annotated right on the charts.
			</div>
		</div>
	</div>
</section>
