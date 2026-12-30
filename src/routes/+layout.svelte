<script lang="ts">
	import './layout.css';
	import { onMount } from 'svelte';
	import { QueryClientProvider } from '@tanstack/svelte-query';
	import { PLAUSIBLE_SCRIPT_URL } from '$app/env/public';
	import favicon from '#lib/assets/favicon.svg';
	import { queryClient } from '#lib/query-client.js';
	import { theme } from '#lib/theme.svelte.js';
	import { pruneExpiredCache } from '#lib/cache.js';
	import { initPlausible } from '#lib/plausible.js';
	import Header from '#lib/components/Header.svelte';
	import Footer from '#lib/components/Footer.svelte';
	import AboutDataDialog from '#lib/components/AboutDataDialog.svelte';
	import Toast from '#lib/components/Toast.svelte';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();
	let aboutOpen = $state(false);

	onMount(() => {
		theme.init();
		void pruneExpiredCache();
		initPlausible(PLAUSIBLE_SCRIPT_URL);
	});
</script>

<svelte:head>
	<link rel="icon" href={favicon} />
</svelte:head>

<QueryClientProvider client={queryClient}>
	<div class="app-frame">
		<a class="skip-link" href="#main-content">Skip to main content</a>
		<Header onAbout={() => (aboutOpen = true)} />
		<main id="main-content" class="site-main" tabindex="-1">
			{@render children()}
		</main>
		<Footer onAbout={() => (aboutOpen = true)} />
	</div>
	<AboutDataDialog bind:open={aboutOpen} />
	<Toast />
</QueryClientProvider>
