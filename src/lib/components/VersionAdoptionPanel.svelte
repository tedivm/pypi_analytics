<script lang="ts">
	import EChart from './EChart.svelte';
	import ErrorBox from './ErrorBox.svelte';
	import type { EChartsCoreOption } from '#lib/charts/register.js';
	import { CHART_PALETTE, getChartTokens } from '#lib/chart-theme.js';
	import { TOP_VERSION_OPTIONS } from '#lib/constants.js';
	import { buildVersionAdoptionData } from '#lib/aggregate.js';
	import { useVersionAdoption } from '#lib/data.svelte.js';
	import { granularityLabel } from '#lib/dates.js';
	import {
		escapeHtml,
		formatBucket,
		formatCompact,
		formatNumber,
		formatPercent
	} from '#lib/format.js';
	import { theme } from '#lib/theme.svelte.js';
	import type { DateRange, Granularity } from '#lib/types.js';

	let {
		pkg,
		range,
		granularity,
		topN,
		onTopNChange,
		enabled = true
	}: {
		pkg: string;
		range: DateRange;
		granularity: Granularity;
		topN: number;
		onTopNChange: (topN: number) => void;
		enabled?: boolean;
	} = $props();

	const query = useVersionAdoption(
		() => pkg,
		() => range,
		() => granularity,
		() => topN,
		() => enabled
	);

	const tokens = $derived(getChartTokens(theme.value));
	const otherColor = $derived(theme.value === 'dark' ? '#64748b' : '#94a3b8');

	const data = $derived(buildVersionAdoptionData(query.data?.rows ?? [], query.data?.totals ?? []));

	const totalByBucket = $derived(
		new Map((query.data?.totals ?? []).map((row) => [row.bucket, row.downloads]))
	);

	function colorFor(seriesName: string, index: number): string {
		if (seriesName === 'Other') return otherColor;
		return CHART_PALETTE[index % CHART_PALETTE.length];
	}

	function tooltipFormatter(raw: unknown): string {
		const params = (Array.isArray(raw) ? raw : [raw]) as {
			dataIndex?: number;
			seriesName?: string;
			marker?: string;
			value?: unknown;
		}[];
		const first = params[0];
		if (!first) return '';
		const index = first.dataIndex ?? 0;
		const bucket = data.buckets[index];
		const total = totalByBucket.get(bucket) ?? 1;
		let html = `<div style="font-weight:600;margin-bottom:5px">${escapeHtml(formatBucket(bucket, granularity))}</div>`;
		for (const param of [...params].reverse()) {
			const value = Number(param.value ?? 0);
			const share = total > 0 ? (value / total) * 100 : 0;
			html += `<div style="display:flex;justify-content:space-between;gap:18px;line-height:1.65">`;
			html += `<span>${param.marker ?? ''}${escapeHtml(param.seriesName ?? '')}</span>`;
			html += `<span><b>${formatNumber(value)}</b> <span style="opacity:0.7">${formatPercent(share)}</span></span></div>`;
		}
		return html;
	}

	const option = $derived.by<EChartsCoreOption>(() => {
		const chartTokens = tokens;
		return {
			animationDuration: 350,
			textStyle: { color: chartTokens.text, fontFamily: 'inherit' },
			grid: { left: 58, right: 16, top: 18, bottom: 28, containLabel: false },
			tooltip: {
				trigger: 'axis',
				axisPointer: { type: 'line', lineStyle: { color: chartTokens.axis } },
				backgroundColor: chartTokens.tooltipBg,
				borderColor: chartTokens.tooltipBorder,
				textStyle: { color: chartTokens.tooltipText, fontSize: 12 },
				formatter: tooltipFormatter
			},
			xAxis: {
				type: 'category',
				data: data.buckets,
				boundaryGap: false,
				axisLine: { lineStyle: { color: chartTokens.axis } },
				axisTick: { show: false },
				axisLabel: {
					color: chartTokens.muted,
					fontSize: 10.5,
					hideOverlap: true,
					formatter: (value: string) => {
						const parsed = formatBucket(value, granularity);
						return granularity === 'month'
							? parsed.replace(/\s\d{4}$/, '')
							: parsed.replace(/^Week of /, '').replace(/,\s\d{4}$/, '');
					}
				}
			},
			yAxis: {
				type: 'value',
				axisLine: { show: false },
				axisTick: { show: false },
				splitLine: { lineStyle: { color: chartTokens.grid } },
				axisLabel: {
					color: chartTokens.muted,
					fontSize: 10.5,
					formatter: (value: number) => formatCompact(value)
				}
			},
			series: data.series.map((series, index) => {
				const color = colorFor(series.name, index);
				return {
					name: series.name,
					type: 'line',
					stack: 'versions',
					data: series.values,
					showSymbol: false,
					smooth: false,
					lineStyle: { width: 0.8, color },
					itemStyle: { color },
					areaStyle: { color, opacity: series.isOther ? 0.35 : 0.82 },
					emphasis: { focus: 'series' }
				};
			})
		};
	});

	const ariaLabel = $derived.by(() => {
		const total = data.series.reduce(
			(sum, series) => sum + series.values.reduce((sub, value) => sub + value, 0),
			0
		);
		return `Version adoption for ${pkg} from ${range.start} to ${range.end}: top ${topN} versions plus Other, ${data.buckets.length} ${granularity} buckets, ${formatCompact(total)} downloads.`;
	});
</script>

<div class="panel">
	<div class="panel-head">
		<div>
			<h2 class="panel-title">Version adoption over time</h2>
			<div class="panel-subtitle">
				Top {topN} versions + Other · {granularityLabel(granularity)} buckets
			</div>
		</div>
		<div class="segmented" role="group" aria-label="Number of versions shown">
			{#each TOP_VERSION_OPTIONS as optionValue (optionValue)}
				<button
					type="button"
					class="seg-btn"
					aria-pressed={topN === optionValue}
					onclick={() => onTopNChange(optionValue)}
				>
					Top {optionValue}
				</button>
			{/each}
		</div>
	</div>
	<div class="panel-body">
		{#if query.isError}
			<ErrorBox
				title="Couldn't load version adoption"
				message={query.error instanceof Error
					? query.error.message
					: 'The version adoption query failed.'}
				compact={true}
				onRetry={() => query.refetch()}
			/>
		{:else if query.isPending}
			<div class="skeleton" style="height: 320px;"></div>
		{:else if data.buckets.length === 0 || data.series.length === 0}
			<div class="note-box">No version data in this date range.</div>
		{:else}
			<EChart {option} height="320px" {ariaLabel} />
			<div class="chart-legend">
				{#each data.series as series, index (series.name)}
					<span class="legend-item">
						<span class="legend-dot" style={`background:${colorFor(series.name, index)}`}></span>
						<span class="mono">{series.name}</span>
					</span>
				{/each}
			</div>
		{/if}
	</div>
</div>
