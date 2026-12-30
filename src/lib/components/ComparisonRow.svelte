<script lang="ts">
	import { resolve } from '$app/paths';
	import Icon from './Icon.svelte';
	import { useKpis, usePackageMetadata } from '#lib/data.svelte.js';
	import { formatChangePercent, formatCompact, formatIsoDate, formatNumber } from '#lib/format.js';
	import type { DateRange } from '#lib/types.js';

	let {
		pkg,
		primary,
		range,
		latest,
		enabled,
		color,
		onRemove
	}: {
		pkg: string;
		primary: string;
		range: DateRange;
		latest?: string;
		enabled: boolean;
		color: string;
		onRemove: (name: string) => void;
	} = $props();

	const kpis = useKpis(
		() => pkg,
		() => range,
		() => latest,
		() => enabled
	);
	const metadata = usePackageMetadata(() => pkg);

	const changeClass = $derived.by(() => {
		const change = kpis.data?.changePercent;
		if (change === null || change === undefined) return 'text-[var(--muted)]';
		return change >= 0 ? 'delta-up' : 'delta-down';
	});
</script>

<tr>
	<td>
		<div class="flex items-center gap-2">
			<span class="h-2.5 w-2.5 shrink-0 rounded-sm" style={`background:${color}`}></span>
			<a class="link mono" href={resolve('/packages/[name]', { name: pkg })}>{pkg}</a>
			{#if pkg === primary}
				<span class="badge">primary</span>
			{:else}
				<button
					type="button"
					class="chip-remove"
					aria-label={`Remove ${pkg} from comparison`}
					onclick={() => onRemove(pkg)}
				>
					<Icon name="close" size={12} />
				</button>
			{/if}
		</div>
	</td>
	{#if kpis.isError}
		<td colspan="7" class="text-left text-[var(--bad)]">Could not load metrics for {pkg}.</td>
		<td>—</td>
		<td>—</td>
	{:else}
		<td title={kpis.data ? formatNumber(kpis.data.allTime) : undefined}>
			{#if kpis.data}
				{formatCompact(kpis.data.allTime)}
			{:else}
				<span class="skeleton inline-block h-3.5 w-14"></span>
			{/if}
		</td>
		<td title={kpis.data ? formatNumber(kpis.data.lastDay) : undefined}>
			{#if kpis.data}
				{formatCompact(kpis.data.lastDay)}
			{:else}
				<span class="skeleton inline-block h-3.5 w-12"></span>
			{/if}
		</td>
		<td title={kpis.data ? formatNumber(kpis.data.last7d) : undefined}>
			{#if kpis.data}
				{formatCompact(kpis.data.last7d)}
			{:else}
				<span class="skeleton inline-block h-3.5 w-12"></span>
			{/if}
		</td>
		<td title={kpis.data ? formatNumber(kpis.data.last30d) : undefined}>
			{#if kpis.data}
				{formatCompact(kpis.data.last30d)}
			{:else}
				<span class="skeleton inline-block h-3.5 w-12"></span>
			{/if}
		</td>
		<td title={kpis.data ? formatNumber(kpis.data.rangeTotal) : undefined}>
			{#if kpis.data}
				{formatCompact(kpis.data.rangeTotal)}
			{:else}
				<span class="skeleton inline-block h-3.5 w-12"></span>
			{/if}
		</td>
		<td class={changeClass}>
			{#if kpis.data}
				{formatChangePercent(kpis.data.changePercent)}
			{:else}
				<span class="skeleton inline-block h-3.5 w-10"></span>
			{/if}
		</td>
		<td>
			{#if metadata.data}
				<span class="mono">{metadata.data.version || '—'}</span>
			{:else if metadata.isPending}
				<span class="skeleton inline-block h-3.5 w-10"></span>
			{:else}
				—
			{/if}
		</td>
		<td>
			{#if metadata.data?.latestReleaseAt}
				{formatIsoDate(metadata.data.latestReleaseAt.slice(0, 10))}
			{:else if metadata.isPending}
				<span class="skeleton inline-block h-3.5 w-16"></span>
			{:else}
				—
			{/if}
		</td>
	{/if}
</tr>
