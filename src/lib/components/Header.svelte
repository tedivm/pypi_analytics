<script lang="ts">
	import { page } from '$app/state';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import Icon from './Icon.svelte';
	import SearchCombobox from './SearchCombobox.svelte';
	import ThemeToggle from './ThemeToggle.svelte';
	import { SITE_NAME } from '#lib/constants.js';

	let { onAbout }: { onAbout: () => void } = $props();
	const isHome = $derived(page.route.id === '/');

	function openPackage(name: string): void {
		void goto(resolve('/packages/[name]', { name }));
	}
</script>

<header class="topbar">
	<div class="container-page topbar-inner">
		<a class="brand" href={resolve('/')} aria-label="{SITE_NAME} home">
			<span class="brand-mark">
				<Icon name="chart" size={19} />
			</span>
			<span class="flex flex-col">
				<span class="brand-name">{SITE_NAME}</span>
				<span class="brand-sub">Independent package analytics</span>
			</span>
		</a>

		{#if !isHome}
			<div class="header-search">
				<SearchCombobox
					variant="compact"
					placeholder="Search another package…"
					inputId="header-package-search"
					onSelect={openPackage}
				/>
			</div>
		{/if}

		<nav class="nav-actions" aria-label="Site actions">
			<button type="button" class="btn btn-ghost btn-sm" aria-label="About data" onclick={onAbout}>
				<Icon name="info" size={15} />
				<span class="hidden sm:inline" aria-hidden="true">About data</span>
			</button>
			<ThemeToggle />
		</nav>
	</div>
</header>
