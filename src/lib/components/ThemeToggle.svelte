<script lang="ts">
	import Icon from './Icon.svelte';
	import { theme } from '#lib/theme.svelte.js';

	const isDark = $derived(theme.value === 'dark');
</script>

<button
	type="button"
	class="icon-btn"
	aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
	title={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
	onclick={() => theme.toggle()}
>
	<Icon name={isDark ? 'sun' : 'moon'} size={17} />
</button>
