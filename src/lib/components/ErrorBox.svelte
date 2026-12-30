<script lang="ts">
	import Icon from './Icon.svelte';

	let {
		title = 'Something went wrong',
		message,
		onRetry,
		retryLabel = 'Retry',
		compact = false
	}: {
		title?: string;
		message: string;
		onRetry?: () => void;
		retryLabel?: string;
		compact?: boolean;
	} = $props();
</script>

<div class="error-box" role="alert">
	<div class="flex items-start gap-2.5">
		<span class="mt-0.5 shrink-0"><Icon name="alert" size={16} /></span>
		<div class="min-w-0 flex-1">
			<div class="font-semibold">{title}</div>
			<div class="mt-0.5 text-[0.79rem] leading-relaxed opacity-90">{message}</div>
		</div>
		{#if onRetry}
			<button type="button" class="btn btn-sm shrink-0" onclick={onRetry}>
				<Icon name="refresh" size={13} />
				{retryLabel}
			</button>
		{/if}
	</div>
	{#if !compact}
		<p class="mt-2 text-[0.73rem] leading-relaxed text-[var(--muted)]">
			ClickHouse's public ClickPy endpoint is shared community infrastructure. The site waits for
			retries rather than polling aggressively.
		</p>
	{/if}
</div>
