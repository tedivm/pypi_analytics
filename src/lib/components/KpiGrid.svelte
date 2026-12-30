<script lang="ts">
	import ErrorBox from './ErrorBox.svelte';
	import { formatChangePercent, formatCompact, formatIsoDate, formatNumber } from '#lib/format.js';
	import type { KpiData } from '#lib/types.js';

	let {
		data,
		pending,
		error,
		onRetry,
		metadataPending,
		latestVersion,
		latestReleaseAt,
		releaseCount
	}: {
		data: KpiData | null;
		pending: boolean;
		error: string | null;
		onRetry: () => void;
		metadataPending: boolean;
		latestVersion?: string;
		latestReleaseAt?: string | null;
		releaseCount?: number;
	} = $props();

	const changeClass = $derived.by(() => {
		const change = data?.changePercent;
		if (change === null || change === undefined) return 'text-[var(--muted)]';
		return change >= 0 ? 'delta-up' : 'delta-down';
	});

	const cards = $derived.by(() => {
		if (!data) return [];
		return [
			{
				label: 'Last day',
				value: formatCompact(data.lastDay),
				full: formatNumber(data.lastDay),
				sub: `Latest day · ${formatIsoDate(data.rangeEnd)}`
			},
			{
				label: 'Last 7 days',
				value: formatCompact(data.last7d),
				full: formatNumber(data.last7d),
				sub: 'Rolling 7-day total'
			},
			{
				label: 'Last 30 days',
				value: formatCompact(data.last30d),
				full: formatNumber(data.last30d),
				sub: 'Rolling 30-day total'
			},
			{
				label: 'All-time',
				value: formatCompact(data.allTime),
				full: formatNumber(data.allTime),
				sub: 'Full ClickPy history'
			},
			{
				label: 'Avg / day in range',
				value: formatCompact(Math.round(data.averagePerDay)),
				full: formatNumber(Math.round(data.averagePerDay)),
				sub: 'Change vs prior period',
				change: data.changePercent
			}
		];
	});
</script>

{#if error && !data}
	<ErrorBox title="Couldn't load download metrics" message={error} {onRetry} />
{:else}
	<div class="kpi-grid">
		{#if pending && !data}
			{#each [0, 1, 2, 3, 4, 5] as index (index)}
				<div class="kpi-card">
					<div class="skeleton h-3 w-20"></div>
					<div class="skeleton mt-3 h-7 w-24"></div>
					<div class="skeleton mt-3 h-3 w-28"></div>
				</div>
			{/each}
		{:else}
			{#each cards as card (card.label)}
				<div class="kpi-card">
					<div class="kpi-label">{card.label}</div>
					<div class="kpi-value" title={card.full}>{card.value}</div>
					{#if card.change !== undefined}
						<div class="kpi-sub flex items-center gap-1.5">
							<span class={changeClass}>{formatChangePercent(card.change)}</span>
							<span>vs prior period</span>
						</div>
					{:else}
						<div class="kpi-sub">{card.sub}</div>
					{/if}
				</div>
			{/each}
			<div class="kpi-card">
				<div class="kpi-label">Latest release</div>
				{#if metadataPending}
					<div class="skeleton mt-2 h-7 w-20"></div>
					<div class="skeleton mt-3 h-3 w-24"></div>
				{:else if latestVersion}
					<div class="kpi-value mono text-[1.15rem]">{latestVersion}</div>
					<div class="kpi-sub">
						{#if latestReleaseAt}
							Released {formatIsoDate(latestReleaseAt.slice(0, 10))}
						{:else}
							{releaseCount ?? 0} releases
						{/if}
					</div>
				{:else}
					<div class="kpi-value">—</div>
					<div class="kpi-sub">Metadata unavailable</div>
				{/if}
			</div>
		{/if}
	</div>
{/if}
