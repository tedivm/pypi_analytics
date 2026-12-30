<script lang="ts">
	import { SvelteMap } from 'svelte/reactivity';
	import EChart from './EChart.svelte';
	import type { EChartsCoreOption } from '#lib/charts/register.js';
	import { CHART_PALETTE, getChartTokens } from '#lib/chart-theme.js';
	import { COUNTING_CHANGE_DATE } from '#lib/constants.js';
	import { buildTimeSeriesMatrix, indexSeriesValues } from '#lib/aggregate.js';
	import { bucketKeyForDate } from '#lib/dates.js';
	import { escapeHtml, formatBucket, formatCompact, formatNumber } from '#lib/format.js';
	import { theme } from '#lib/theme.svelte.js';
	import type {
		ChartScale,
		ComparisonMode,
		DateRange,
		Granularity,
		PackageRelease,
		TimeSeriesRow
	} from '#lib/types.js';

	let {
		packages,
		rows,
		range,
		granularity,
		scale,
		markers,
		comparisonMode,
		releases = []
	}: {
		packages: string[];
		rows: TimeSeriesRow[];
		range: DateRange;
		granularity: Granularity;
		scale: ChartScale;
		markers: boolean;
		comparisonMode: ComparisonMode;
		releases?: PackageRelease[];
	} = $props();

	interface TooltipParam {
		dataIndex?: number;
		seriesName?: string;
		marker?: string;
		value?: unknown;
	}

	const tokens = $derived(getChartTokens(theme.value));
	const matrix = $derived(buildTimeSeriesMatrix(rows, packages));
	const isComparison = $derived(packages.length > 1);
	const indexed = $derived(comparisonMode === 'indexed' && isComparison);

	const filteredReleases = $derived(
		markers && !isComparison
			? releases.filter(
					(release) => release.uploadedDate >= range.start && release.uploadedDate <= range.end
				)
			: []
	);

	const releasesByBucket = $derived.by(() => {
		const map = new SvelteMap<string, PackageRelease[]>();
		const buckets = new Set(matrix.buckets);
		for (const release of filteredReleases) {
			const key = bucketKeyForDate(release.uploadedDate, granularity);
			if (!buckets.has(key)) continue;
			const list = map.get(key);
			if (list) list.push(release);
			else map.set(key, [release]);
		}
		return map;
	});

	const countingChangeBucket = $derived.by(() => {
		if (COUNTING_CHANGE_DATE < range.start || COUNTING_CHANGE_DATE > range.end) return null;
		const key = bucketKeyForDate(COUNTING_CHANGE_DATE, granularity);
		return matrix.buckets.includes(key) ? key : null;
	});

	function formatTooltip(raw: unknown): string {
		const list = Array.isArray(raw) ? (raw as TooltipParam[]) : [raw as TooltipParam];
		const primary = list.find((param) => param.seriesName !== 'Releases') ?? list[0];
		if (!primary) return '';
		const index = primary.dataIndex ?? 0;
		const bucket = matrix.buckets[index];
		if (!bucket) return '';

		let html = `<div style="font-weight:600;margin-bottom:5px">${escapeHtml(formatBucket(bucket, granularity))}</div>`;
		for (const param of list) {
			if (param.seriesName === 'Releases') continue;
			const series = matrix.series.find((entry) => entry.name === param.seriesName);
			const rawValue = series?.values[index] ?? 0;
			const value = typeof param.value === 'number' ? param.value : rawValue;
			const valueText =
				indexed && typeof param.value === 'number'
					? `${formatNumber(value)} <span style="opacity:0.65">index</span>`
					: formatNumber(rawValue);
			html += `<div style="display:flex;justify-content:space-between;gap:18px;line-height:1.65">`;
			html += `<span>${param.marker ?? ''}${escapeHtml(param.seriesName ?? '')}</span>`;
			html += `<b>${valueText}</b></div>`;
		}

		const bucketReleases = releasesByBucket.get(bucket);
		if (bucketReleases && bucketReleases.length > 0) {
			const shown = bucketReleases.slice(0, 4).map((release) => escapeHtml(release.version));
			const more = bucketReleases.length > 4 ? ` +${bucketReleases.length - 4} more` : '';
			html += `<div style="margin-top:6px;padding-top:6px;border-top:1px solid ${tokens.grid};font-size:11px;opacity:0.85">Release${bucketReleases.length > 1 ? 's' : ''}: ${shown.join(', ')}${more}</div>`;
		}
		return html;
	}

	const option = $derived.by<EChartsCoreOption>(() => {
		const chartTokens = tokens;
		const bucketList = matrix.buckets;
		const releaseBuckets = [...releasesByBucket.keys()];
		const logScale = scale === 'log' && !indexed;

		const series: Record<string, unknown>[] = matrix.series.map((seriesEntry, index) => {
			const color = CHART_PALETTE[index % CHART_PALETTE.length];
			const rawValues = seriesEntry.values;
			const chartValues = indexed ? indexSeriesValues(rawValues) : rawValues;
			const values = logScale
				? chartValues.map((value) => (value > 0 ? value : null))
				: chartValues;
			const markLines: Record<string, unknown>[] = [];
			if (index === 0) {
				for (const bucket of releaseBuckets) {
					markLines.push({ xAxis: bucket });
				}
				if (countingChangeBucket) {
					markLines.push({
						xAxis: countingChangeBucket,
						lineStyle: {
							color: chartTokens.warning,
							type: 'solid',
							width: 1.5,
							opacity: 0.85
						}
					});
				}
			}
			return {
				name: seriesEntry.name,
				type: 'line',
				data: values,
				showSymbol: false,
				smooth: false,
				connectNulls: false,
				lineStyle: { width: 2.2, color },
				itemStyle: { color },
				areaStyle: { color, opacity: isComparison ? 0.05 : 0.13 },
				emphasis: { focus: 'series' },
				markLine:
					index === 0 && markLines.length > 0
						? {
								silent: true,
								symbol: ['none', 'none'],
								animation: false,
								label: { show: false },
								lineStyle: { color: chartTokens.axis, type: 'dashed', width: 1 },
								data: markLines
							}
						: undefined
			};
		});

		if (releaseBuckets.length > 0) {
			series.push({
				name: 'Releases',
				type: 'scatter',
				silent: true,
				tooltip: { show: false },
				symbol: 'triangle',
				symbolRotate: 180,
				symbolSize: 7,
				itemStyle: { color: chartTokens.accent },
				z: 4,
				data: releaseBuckets.map((bucket) => [bucket, 0])
			});
		}

		const labelFormatter = (value: string): string => {
			const parsed = formatBucket(value, granularity);
			return granularity === 'month'
				? parsed.replace(/\s\d{4}$/, '')
				: parsed.replace(/^Week of /, '').replace(/,\s\d{4}$/, '');
		};

		return {
			animationDuration: 350,
			textStyle: { color: chartTokens.text, fontFamily: 'inherit' },
			grid: { left: 56, right: 16, top: 24, bottom: 62, containLabel: false },
			tooltip: {
				trigger: 'axis',
				backgroundColor: chartTokens.tooltipBg,
				borderColor: chartTokens.tooltipBorder,
				textStyle: { color: chartTokens.tooltipText, fontSize: 12 },
				axisPointer: { type: 'line', lineStyle: { color: chartTokens.axis } },
				formatter: formatTooltip
			},
			xAxis: {
				type: 'category',
				data: bucketList,
				boundaryGap: false,
				axisLine: { lineStyle: { color: chartTokens.axis } },
				axisTick: { show: false },
				axisLabel: {
					color: chartTokens.muted,
					hideOverlap: true,
					fontSize: 10.5,
					formatter: labelFormatter
				}
			},
			yAxis: {
				type: logScale ? 'log' : 'value',
				min: logScale ? 1 : undefined,
				logBase: 10,
				axisLine: { show: false },
				axisTick: { show: false },
				splitLine: { lineStyle: { color: chartTokens.grid } },
				axisLabel: {
					color: chartTokens.muted,
					fontSize: 10.5,
					formatter: (value: number) => (indexed ? String(Math.round(value)) : formatCompact(value))
				}
			},
			dataZoom: [
				{
					type: 'inside',
					xAxisIndex: 0,
					filterMode: 'none',
					zoomOnMouseWheel: false,
					moveOnMouseMove: true
				},
				{
					type: 'slider',
					xAxisIndex: 0,
					height: 18,
					bottom: 12,
					borderColor: chartTokens.axis,
					backgroundColor: 'transparent',
					fillerColor: 'transparent',
					handleStyle: { color: chartTokens.accent, borderColor: chartTokens.accent },
					moveHandleStyle: { color: chartTokens.accent, opacity: 0.35 },
					textStyle: { color: chartTokens.muted, fontSize: 10 },
					dataBackground: {
						lineStyle: { color: chartTokens.axis },
						areaStyle: { color: chartTokens.grid }
					}
				}
			],
			series
		};
	});

	const ariaLabel = $derived.by(() => {
		const names = packages.join(', ');
		const points = matrix.buckets.length;
		const total = matrix.series.reduce(
			(sum, entry) => sum + entry.values.reduce((sub, value) => sub + value, 0),
			0
		);
		return `Download history for ${names} from ${range.start} to ${range.end}: ${points} ${granularity} buckets, ${formatCompact(total)} downloads${indexed ? ', indexed to 100 at the first bucket' : ''}.`;
	});
</script>

<EChart {option} height="360px" {ariaLabel} />

<div class="chart-legend">
	{#each packages as pkg, index (pkg)}
		<span class="legend-item">
			<span class="legend-dot" style={`background:${CHART_PALETTE[index % CHART_PALETTE.length]}`}
			></span>
			<span class="mono">{pkg}</span>
		</span>
	{/each}
	{#if filteredReleases.length > 0}
		<span class="legend-item">
			<span
				class="legend-dot"
				style={`background:${tokens.accent};clip-path:polygon(50% 100%,0 0,100% 0)`}
			></span>
			Release markers ({filteredReleases.length})
		</span>
	{/if}
	{#if countingChangeBucket}
		<span class="legend-item">
			<span class="legend-dot" style={`background:${tokens.warning}`}></span>
			Counting change (2026-08-24)
		</span>
	{/if}
</div>
