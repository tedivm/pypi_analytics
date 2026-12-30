<script lang="ts">
	import EChart from './EChart.svelte';
	import ErrorBox from './ErrorBox.svelte';
	import Icon from './Icon.svelte';
	import { SvelteMap } from 'svelte/reactivity';
	import type { EChartsCoreOption } from '#lib/charts/register.js';
	import { CHART_PALETTE, getChartTokens } from '#lib/chart-theme.js';
	import { COUNTRY_VIEWS } from '#lib/constants.js';
	import { topWithOther } from '#lib/aggregate.js';
	import { useBreakdown, useCountries } from '#lib/data.svelte.js';
	import { escapeHtml, formatCompact, formatNumber, formatPercent } from '#lib/format.js';
	import { theme } from '#lib/theme.svelte.js';
	import { loadWorldMap } from '#lib/world-map.js';
	import type { BreakdownDimension, BreakdownRow, CountryView, DateRange } from '#lib/types.js';

	let {
		dimension,
		pkg,
		range,
		total,
		countryView = 'bar',
		onCountryViewChange
	}: {
		dimension: BreakdownDimension;
		pkg: string;
		range: DateRange;
		total?: number;
		countryView?: CountryView;
		onCountryViewChange?: (view: CountryView) => void;
	} = $props();

	const META: Record<
		BreakdownDimension,
		{ title: string; subtitle: string; topN: number; chart: 'bar' | 'donut' }
	> = {
		python: {
			title: 'Python version',
			subtitle: 'Minor version reported by installers',
			topN: 8,
			chart: 'bar'
		},
		system: {
			title: 'Operating system',
			subtitle: 'Host OS reported by installers',
			topN: 6,
			chart: 'donut'
		},
		installer: {
			title: 'Installer',
			subtitle: 'pip, uv, poetry, and friends',
			topN: 8,
			chart: 'bar'
		},
		filetype: {
			title: 'File type',
			subtitle: 'Distribution archive format',
			topN: 6,
			chart: 'donut'
		},
		version: {
			title: 'Package version',
			subtitle: 'Top versions downloaded in range',
			topN: 10,
			chart: 'bar'
		},
		country: {
			title: 'Country',
			subtitle: 'IP-derived download origin',
			topN: 10,
			chart: 'bar'
		}
	};

	const meta = $derived(META[dimension]);
	const isCountry = $derived(dimension === 'country');

	const query = useBreakdown(
		() => dimension,
		() => pkg,
		() => range
	);
	const countriesQuery = useCountries(() => isCountry);

	const tokens = $derived(getChartTokens(theme.value));
	const otherColor = $derived(theme.value === 'dark' ? '#64748b' : '#94a3b8');

	const countryNameByCode = $derived(
		new SvelteMap((countriesQuery.data ?? []).map((country) => [country.code, country.name]))
	);

	const groupedRows = $derived.by<BreakdownRow[]>(() => {
		const raw = query.data ?? [];
		const merged = new SvelteMap<string, number>();
		for (const row of raw) {
			const rawLabel = row.label.trim();
			let label = rawLabel || 'Unknown';
			if (isCountry) {
				const code = rawLabel.toUpperCase();
				if (!code) label = 'Unknown';
				else {
					const mapped = countryNameByCode.get(code);
					label = mapped ?? (countriesQuery.isError ? code : 'Unknown');
				}
			}
			merged.set(label, (merged.get(label) ?? 0) + row.downloads);
		}
		return [...merged.entries()].map(([label, downloads]) => ({ label, downloads }));
	});

	const topRows = $derived(topWithOther(groupedRows, meta.topN, total));
	const displayRows = $derived(
		topRows.map((row, index) => ({
			...row,
			color: row.label === 'Other' ? otherColor : CHART_PALETTE[index % CHART_PALETTE.length]
		}))
	);
	const denominator = $derived.by(() => {
		const topSum = topRows.reduce((sum, row) => sum + row.downloads, 0);
		return Math.max(total ?? 0, topSum, 1);
	});

	const isPending = $derived(query.isPending || (isCountry && countriesQuery.isPending));
	const errorMessage = $derived.by(() => {
		if (!query.isError) return null;
		return query.error instanceof Error ? query.error.message : 'The breakdown query failed.';
	});

	// Map loading (only fetched when needed)
	let mapReady = $state(false);
	let mapLoading = $state(false);
	let mapError = $state<string | null>(null);

	async function prepareMap(): Promise<void> {
		if (mapReady || mapLoading) return;
		mapLoading = true;
		mapError = null;
		try {
			await loadWorldMap();
			mapReady = true;
		} catch (error) {
			mapError = error instanceof Error ? error.message : 'Could not load the world map.';
		} finally {
			mapLoading = false;
		}
	}

	$effect(() => {
		if (isCountry && countryView === 'map' && !mapReady && !mapLoading && !mapError) {
			void prepareMap();
		}
	});

	const mapData = $derived.by(() => {
		if (!isCountry) return [];
		const merged = new SvelteMap<string, number>();
		for (const row of query.data ?? []) {
			const code = row.label.trim().toUpperCase();
			if (!/^[A-Z]{2}$/.test(code)) continue;
			merged.set(code, (merged.get(code) ?? 0) + row.downloads);
		}
		const max = Math.max(1, ...merged.values());
		const accentRgb = theme.value === 'dark' ? '91, 157, 255' : '29, 78, 216';
		return [...merged.entries()].map(([code, downloads]) => {
			const ratio = downloads / max;
			return {
				name: code,
				value: downloads,
				fullName: countryNameByCode.get(code) ?? code,
				itemStyle: {
					areaColor: `rgba(${accentRgb}, ${(0.2 + 0.75 * Math.sqrt(ratio)).toFixed(3)})`
				}
			};
		});
	});

	function shareOf(downloads: number): string {
		return formatPercent((downloads / denominator) * 100);
	}

	function percentFormatter(name: string): string {
		const html = escapeHtml(name);
		return `<b>${html}</b>`;
	}

	const option = $derived.by<EChartsCoreOption>(() => {
		const chartTokens = tokens;
		if (isCountry && countryView === 'map') {
			return {
				animationDuration: 300,
				textStyle: { color: chartTokens.text, fontFamily: 'inherit' },
				tooltip: {
					trigger: 'item',
					backgroundColor: chartTokens.tooltipBg,
					borderColor: chartTokens.tooltipBorder,
					textStyle: { color: chartTokens.tooltipText, fontSize: 12 },
					formatter: (raw: unknown) => {
						const param = raw as { name?: string; value?: unknown };
						const value = Number(param.value);
						if (!param.name || !Number.isFinite(value) || value <= 0) return '';
						const label = countryNameByCode.get(param.name) ?? param.name;
						return `<b>${escapeHtml(label)}</b><br/>${formatNumber(value)} downloads (${formatPercent((value / denominator) * 100)})`;
					}
				},
				series: [
					{
						type: 'map',
						map: 'world-countries',
						roam: false,
						zoom: 1.04,
						selectedMode: false,
						label: { show: false },
						itemStyle: {
							areaColor: theme.value === 'dark' ? '#182235' : '#e8eef9',
							borderColor: chartTokens.axis,
							borderWidth: 0.5
						},
						emphasis: {
							label: { show: false },
							itemStyle: { areaColor: chartTokens.accent }
						},
						data: mapData
					}
				]
			};
		}

		if (meta.chart === 'donut') {
			return {
				animationDuration: 300,
				textStyle: { color: chartTokens.text, fontFamily: 'inherit' },
				tooltip: {
					trigger: 'item',
					backgroundColor: chartTokens.tooltipBg,
					borderColor: chartTokens.tooltipBorder,
					textStyle: { color: chartTokens.tooltipText, fontSize: 12 },
					formatter: (raw: unknown) => {
						const param = raw as { name?: string; value?: unknown; percent?: number };
						const value = Number(param.value ?? 0);
						return `${percentFormatter(param.name ?? '')}<br/>${formatNumber(value)} downloads (${formatPercent(param.percent ?? 0)})`;
					}
				},
				series: [
					{
						type: 'pie',
						radius: ['56%', '80%'],
						center: ['50%', '50%'],
						padAngle: 2,
						itemStyle: { borderRadius: 4, borderColor: chartTokens.panel, borderWidth: 2 },
						label: { show: false },
						labelLine: { show: false },
						emphasis: { scale: true, scaleSize: 4 },
						data: topRows.map((row, index) => ({
							name: row.label,
							value: row.downloads,
							itemStyle: {
								color:
									row.label === 'Other' ? otherColor : CHART_PALETTE[index % CHART_PALETTE.length]
							}
						}))
					}
				]
			};
		}

		const reversed = [...topRows].reverse();
		const colorByLabel = new SvelteMap<string, string>();
		topRows.forEach((row, index) => {
			colorByLabel.set(
				row.label,
				row.label === 'Other' ? otherColor : CHART_PALETTE[index % CHART_PALETTE.length]
			);
		});

		return {
			animationDuration: 300,
			textStyle: { color: chartTokens.text, fontFamily: 'inherit' },
			grid: { left: 8, right: 28, top: 8, bottom: 8, containLabel: true },
			tooltip: {
				trigger: 'axis',
				axisPointer: { type: 'shadow', shadowStyle: { color: chartTokens.grid } },
				backgroundColor: chartTokens.tooltipBg,
				borderColor: chartTokens.tooltipBorder,
				textStyle: { color: chartTokens.tooltipText, fontSize: 12 },
				formatter: (raw: unknown) => {
					const list = Array.isArray(raw) ? (raw as { name?: string; value?: unknown }[]) : [];
					const first = list[0];
					if (!first) return '';
					const value = Number(first.value ?? 0);
					return `${percentFormatter(first.name ?? '')}<br/>${formatNumber(value)} downloads (${shareOf(value)})`;
				}
			},
			xAxis: {
				type: 'value',
				axisLine: { show: false },
				axisTick: { show: false },
				splitLine: { lineStyle: { color: chartTokens.grid } },
				axisLabel: { color: chartTokens.muted, fontSize: 10.5, formatter: formatCompact }
			},
			yAxis: {
				type: 'category',
				data: reversed.map((row) => row.label),
				axisLine: { show: false },
				axisTick: { show: false },
				axisLabel: {
					color: chartTokens.text,
					fontSize: 11,
					width: 124,
					overflow: 'truncate'
				}
			},
			series: [
				{
					type: 'bar',
					barMaxWidth: 16,
					itemStyle: { borderRadius: [0, 5, 5, 0] },
					data: reversed.map((row) => ({
						value: row.downloads,
						itemStyle: { color: colorByLabel.get(row.label) ?? chartTokens.accent }
					}))
				}
			]
		};
	});

	const ariaLabel = $derived(
		`${meta.title} breakdown for ${pkg}: ${topRows
			.slice(0, 4)
			.map((row) => `${row.label} ${formatCompact(row.downloads)}`)
			.join(', ')}`
	);
</script>

<div class="panel" data-dimension={dimension}>
	<div class="panel-head">
		<div>
			<h2 class="panel-title">{meta.title}</h2>
			<div class="panel-subtitle">
				{meta.subtitle} · {formatCompact(denominator)} downloads
			</div>
		</div>
		{#if isCountry}
			<div class="segmented" role="group" aria-label="Country visualization">
				{#each COUNTRY_VIEWS as view (view.value)}
					<button
						type="button"
						class="seg-btn"
						aria-pressed={countryView === view.value}
						onclick={() => onCountryViewChange?.(view.value)}
					>
						{view.label}
					</button>
				{/each}
			</div>
		{/if}
	</div>
	<div class="panel-body">
		{#if errorMessage}
			<ErrorBox
				title="Couldn't load {meta.title.toLowerCase()} breakdown"
				message={errorMessage}
				compact={true}
				onRetry={() => query.refetch()}
			/>
		{:else if isPending}
			<div class="skeleton" style="height: 240px;"></div>
			<div class="mt-3 grid gap-2">
				<div class="skeleton h-4 w-3/4"></div>
				<div class="skeleton h-4 w-2/3"></div>
				<div class="skeleton h-4 w-1/2"></div>
			</div>
		{:else if topRows.length === 0}
			<div class="note-box">No {meta.title.toLowerCase()} data in this date range.</div>
		{:else if isCountry && countryView === 'map'}
			{#if mapError}
				<ErrorBox
					title="Couldn't load the world map"
					message={mapError}
					compact={true}
					onRetry={() => prepareMap()}
				/>
			{:else if !mapReady}
				<div class="skeleton" style="height: 250px;"></div>
			{:else}
				<EChart {option} height="250px" {ariaLabel} />
			{/if}
		{:else}
			<EChart {option} height={meta.chart === 'donut' ? '220px' : '250px'} {ariaLabel} />
		{/if}

		{#if !isPending && !errorMessage && topRows.length > 0}
			<ul class="mt-2 grid gap-1.5" aria-label="{meta.title} values">
				{#each displayRows as row (row.label)}
					<li class="flex items-center gap-2 text-[0.78rem]">
						<span class="h-2.5 w-2.5 shrink-0 rounded-sm" style={`background:${row.color}`}></span>
						<span class="min-w-0 flex-1 truncate" title={row.label}>{row.label}</span>
						<span class="tabular text-[var(--muted)]" title={formatNumber(row.downloads)}>
							{formatCompact(row.downloads)}
						</span>
						<span class="tabular w-14 text-right font-medium text-[var(--text)]">
							{shareOf(row.downloads)}
						</span>
					</li>
				{/each}
			</ul>
		{/if}
		{#if !isPending && !errorMessage && topRows.length > 0 && isCountry}
			<p class="mt-2 text-[0.7rem] text-[var(--muted-2)]">
				<Icon name="info" size={11} className="inline-block align-[-1px]" />
				IP-derived origin; some downloads have unknown country.
			</p>
		{/if}
	</div>
</div>
