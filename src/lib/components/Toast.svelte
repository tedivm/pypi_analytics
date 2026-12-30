<script lang="ts">
	import Icon from './Icon.svelte';
	import { toast } from '#lib/toast.svelte.js';
</script>

<div role="status" aria-live="polite">
	{#if toast.message}
		<div class="toast flex items-center gap-2">
			<Icon name="check" size={15} />
			<span>{toast.message}</span>
		</div>
	{/if}
</div>
