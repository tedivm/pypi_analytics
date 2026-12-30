import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const css = readFileSync(new URL('../routes/layout.css', import.meta.url), 'utf8');

function tokenBlock(selector: string): string {
	const start = css.indexOf(selector);
	if (start < 0) throw new Error(`Missing CSS block: ${selector}`);
	const open = css.indexOf('{', start);
	const close = css.indexOf('}', open);
	return css.slice(open + 1, close);
}

function hexToken(block: string, name: string): string {
	const match = new RegExp(`${name}:\\s*(#[0-9a-fA-F]{6})`).exec(block);
	if (!match) throw new Error(`Missing hex token: ${name}`);
	return match[1];
}

function luminance(hex: string): number {
	const channels = [1, 3, 5].map((index) => parseInt(hex.slice(index, index + 2), 16) / 255);
	const linear = channels.map((value) =>
		value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
	);
	return linear[0] * 0.2126 + linear[1] * 0.7152 + linear[2] * 0.0722;
}

function contrast(foreground: string, background: string): number {
	const a = luminance(foreground);
	const b = luminance(background);
	return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

describe('theme text contrast (WCAG AA)', () => {
	const themes = [
		{ name: 'dark', block: tokenBlock(':root') },
		{ name: 'light', block: tokenBlock("[data-theme='light']") }
	];

	for (const theme of themes) {
		it(`keeps small text tokens at or above 4.5:1 in ${theme.name} mode`, () => {
			const backgrounds = ['--bg', '--panel', '--panel-2', '--panel-3'].map((token) =>
				hexToken(theme.block, token)
			);
			const foregrounds = [
				'--text',
				'--muted',
				'--muted-2',
				'--accent',
				'--good',
				'--bad',
				'--warning'
			].map((token) => hexToken(theme.block, token));
			for (const foreground of foregrounds) {
				for (const background of backgrounds) {
					expect(contrast(foreground, background)).toBeGreaterThanOrEqual(4.5);
				}
			}
		});
	}
});
