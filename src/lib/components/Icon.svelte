<script lang="ts">
	type IconName =
		| 'search'
		| 'sun'
		| 'moon'
		| 'info'
		| 'external'
		| 'copy'
		| 'refresh'
		| 'close'
		| 'chart'
		| 'layers'
		| 'globe'
		| 'calendar'
		| 'compare'
		| 'trend'
		| 'database'
		| 'alert'
		| 'check'
		| 'clock';

	let {
		name,
		size = 18,
		className = ''
	}: { name: IconName; size?: number; className?: string } = $props();

	const paths: Record<IconName, string[]> = {
		search: ['M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16Z', 'm21 21-4.35-4.35'],
		sun: [
			'M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10Z',
			'M12 1v2',
			'M12 21v2',
			'm4.22 4.22 1.42 1.42',
			'm18.36 18.36 1.42 1.42',
			'M1 12h2',
			'M21 12h2',
			'm4.22 19.78 1.42-1.42',
			'm18.36 5.64 1.42-1.42'
		],
		moon: ['M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79Z'],
		info: ['M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20Z', 'M12 16v-4', 'M12 8h.01'],
		external: [
			'M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6',
			'M15 3h6v6',
			'M10 14 21 3'
		],
		copy: [
			'M9 9h11a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2v-9a2 2 0 0 1 2-2Z',
			'M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1'
		],
		refresh: ['M21 3v6h-6', 'M3 21v-6h6', 'M21 9a9 9 0 0 0-15-3L3 9', 'M3 15a9 9 0 0 0 15 3l3-3'],
		close: ['M18 6 6 18', 'm6 6 12 12'],
		chart: ['M3 3v18h18', 'M7 16v-5', 'M12 16V8', 'M17 16v-6'],
		layers: ['m12 2 9 5-9 5-9-5 9-5Z', 'm3 12 9 5 9-5', 'm3 17 9 5 9-5'],
		globe: [
			'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20Z',
			'M2 12h20',
			'M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10Z'
		],
		calendar: [
			'M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z',
			'M16 2v4',
			'M8 2v4',
			'M3 10h18'
		],
		compare: ['M8 3 4 7l4 4', 'M4 7h16', 'm16 21 4-4-4-4', 'M20 17H4'],
		trend: ['m22 7-8.5 8.5-5-5L2 17', 'M16 7h6v6'],
		database: [
			'M12 8c4.97 0 9-1.34 9-3s-4.03-3-9-3-9 1.34-9 3 4.03 3 9 3Z',
			'M3 5v14c0 1.66 4.03 3 9 3s9-1.34 9-3V5',
			'M3 12c0 1.66 4.03 3 9 3s9-1.34 9-3'
		],
		alert: [
			'M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0Z',
			'M12 9v4',
			'M12 17h.01'
		],
		check: ['M20 6 9 17l-5-5'],
		clock: ['M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20Z', 'M12 6v6l4 2']
	};
</script>

<svg
	width={size}
	height={size}
	viewBox="0 0 24 24"
	fill="none"
	stroke="currentColor"
	stroke-width="1.8"
	stroke-linecap="round"
	stroke-linejoin="round"
	aria-hidden="true"
	class={className}
>
	{#each paths[name] as d (d)}
		<path {d} />
	{/each}
</svg>
