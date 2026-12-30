import type { Theme } from './theme.svelte';

export const CHART_PALETTE = [
	'#5b9dff',
	'#22d3ee',
	'#a78bfa',
	'#34d399',
	'#fbbf24',
	'#fb7185',
	'#f472b6',
	'#60a5fa',
	'#2dd4bf',
	'#c084fc',
	'#f97316',
	'#94a3b8'
];

export interface ChartTokens {
	text: string;
	muted: string;
	grid: string;
	axis: string;
	tooltipBg: string;
	tooltipBorder: string;
	tooltipText: string;
	panel: string;
	accent: string;
	positive: string;
	negative: string;
	warning: string;
	palette: string[];
}

export function getChartTokens(theme: Theme): ChartTokens {
	if (theme === 'light') {
		return {
			text: '#172033',
			muted: '#5d6b84',
			grid: 'rgba(15, 23, 42, 0.08)',
			axis: 'rgba(15, 23, 42, 0.18)',
			tooltipBg: '#ffffff',
			tooltipBorder: '#dbe3f0',
			tooltipText: '#172033',
			panel: '#ffffff',
			accent: '#1d4ed8',
			positive: '#065f46',
			negative: '#be123c',
			warning: '#b45309',
			palette: CHART_PALETTE
		};
	}
	return {
		text: '#e9eefb',
		muted: '#95a3bd',
		grid: 'rgba(148, 163, 184, 0.12)',
		axis: 'rgba(148, 163, 184, 0.24)',
		tooltipBg: '#131b2c',
		tooltipBorder: '#2c3b59',
		tooltipText: '#e9eefb',
		panel: '#0f1522',
		accent: '#5b9dff',
		positive: '#34d399',
		negative: '#fb7185',
		warning: '#fbbf24',
		palette: CHART_PALETTE
	};
}
