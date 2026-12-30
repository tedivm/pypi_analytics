<script lang="ts">
	import { resolve } from '$app/paths';
	import ComparisonRow from './ComparisonRow.svelte';
	import Icon from './Icon.svelte';
	import SearchCombobox from './SearchCombobox.svelte';
	import { CHART_PALETTE } from '#lib/chart-theme.js';
	import { MAX_COMPARE_PACKAGES } from '#lib/constants.js';
	import type { DateRange } from '#lib/types.js';

	let {
		packages,
		primary,
		range,
		latest,
		enabled,
		onAdd,
		onRemove
	}: {
		packages: string[];
		primary: string;
		range: DateRange;
		latest?: string;
		enabled: boolean;
		onAdd: (name: string) => void;
		onRemove: (name: string) => void;
	} = $props();

	const canAdd = $derived(packages.length < MAX_COMPARE_PACKAGES);
	const isComparing = $derived(packages.length > 1);
	const chips = $derived(
		packages.map((pkg, index) => ({
			pkg,
			color: CHART_PALETTE[index % CHART_PALETTE.length]
		}))
	);
</script>

<div class="panel">
	<div class="panel-head">
		<div>
			<h2 class="panel-title">Compare packages</h2>
			<div class="panel-subtitle">
				Overlay up to four packages in the chart above as raw downloads or indexed to 100 at the
				start of the range. Breakdowns and version adoption stay on the primary package.
			</div>
		</div>
	</div>
	<div class="panel-body">
		<div class="grid gap-2.5">
			{#if canAdd}
				<SearchCombobox
					variant="compact"
					inputId="compare-package-search"
					placeholder="Add a package to compare…"
					onSelect={onAdd}
				/>
			{:else}
				<div class="note-box">
					Comparison is full ({MAX_COMPARE_PACKAGES} packages). Remove one to add another.
				</div>
			{/if}

			<div class="flex flex-wrap items-center gap-2">
				{#each chips as { pkg, color } (pkg)}
					<span class="chip">
						<span class="chip-dot" style={`background:${color}`}></span>
						<a class="mono hover:underline" href={resolve('/packages/[name]', { name: pkg })}>
							{pkg}
						</a>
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
					</span>
				{/each}
			</div>
		</div>

		{#if isComparing}
			<div class="table-scroll mt-4" role="region" aria-label="Package comparison metrics">
				<table class="data-table">
					<caption class="sr-only">
						Download metrics comparison for {packages.join(', ')}
					</caption>
					<thead>
						<tr>
							<th scope="col">Package</th>
							<th scope="col">All-time</th>
							<th scope="col">Last day</th>
							<th scope="col">Last 7d</th>
							<th scope="col">Last 30d</th>
							<th scope="col">Range total</th>
							<th scope="col">Change</th>
							<th scope="col">Latest</th>
							<th scope="col">Released</th>
						</tr>
					</thead>
					<tbody>
						{#each packages as pkg, index (pkg)}
							<ComparisonRow
								{pkg}
								{primary}
								{range}
								{latest}
								{enabled}
								color={CHART_PALETTE[index % CHART_PALETTE.length]}
								{onRemove}
							/>
						{/each}
					</tbody>
				</table>
			</div>
			<p class="mt-2 text-[0.72rem] text-[var(--muted-2)]">
				Change compares the selected range with the preceding period of equal length. Release
				markers are hidden while comparing.
			</p>
		{:else}
			<div class="note-box mt-4">
				Add another package above to compare key metrics side by side. Use the chart mode toggle to
				switch between raw downloads and an indexed view (first bucket = 100).
			</div>
		{/if}
	</div>
</div>
