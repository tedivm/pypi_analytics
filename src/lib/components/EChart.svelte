<script lang="ts">
	import { onMount } from 'svelte';
	import {
		ensureEChartsRegistered,
		init,
		type ECharts,
		type EChartsCoreOption
	} from '#lib/charts/register.js';

	let {
		option,
		height = '320px',
		ariaLabel = 'Chart',
		className = ''
	}: {
		option: EChartsCoreOption;
		height?: string;
		ariaLabel?: string;
		className?: string;
	} = $props();

	let container: HTMLDivElement;
	let chart: ECharts | null = null;
	let ready = $state(false);
	let reduceMotion = $state(false);

	onMount(() => {
		ensureEChartsRegistered();
		chart = init(container, undefined, { renderer: 'canvas' });
		ready = true;

		const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
		reduceMotion = motionQuery.matches;
		const onMotionChange = () => {
			reduceMotion = motionQuery.matches;
		};
		motionQuery.addEventListener('change', onMotionChange);

		let observer: ResizeObserver | null = null;
		if (typeof ResizeObserver !== 'undefined') {
			observer = new ResizeObserver(() => {
				chart?.resize();
			});
			observer.observe(container);
		}

		return () => {
			motionQuery.removeEventListener('change', onMotionChange);
			observer?.disconnect();
			chart?.dispose();
			chart = null;
			ready = false;
		};
	});

	$effect(() => {
		if (!ready || !chart) return;
		const nextOption = option;
		chart.setOption({ ...nextOption, animation: !reduceMotion }, { notMerge: true });
	});
</script>

<div
	bind:this={container}
	class="chart-wrap {className}"
	style={`height: ${height};`}
	role="img"
	aria-label={ariaLabel}
></div>
