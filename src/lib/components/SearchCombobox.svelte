<script lang="ts">
	import { Combobox } from 'bits-ui';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import Icon from './Icon.svelte';
	import { useSearchResults } from '#lib/data.svelte.js';
	import { SEARCH_DEBOUNCE_MS } from '#lib/constants.js';
	import { formatCompact } from '#lib/format.js';
	import { validatePackageName } from '#lib/names.js';

	let {
		placeholder = 'Search a PyPI package…',
		inputId = 'package-search',
		variant = 'hero',
		onSelect,
		autoFocus = false
	}: {
		placeholder?: string;
		inputId?: string;
		variant?: 'hero' | 'compact';
		onSelect?: (name: string) => void;
		autoFocus?: boolean;
	} = $props();

	let query = $state('');
	let debouncedQuery = $state('');
	let open = $state(false);
	let selectedValue = $state('');
	let resetKey = $state(0);

	$effect(() => {
		const current = query;
		const timer = setTimeout(() => {
			debouncedQuery = current;
		}, SEARCH_DEBOUNCE_MS);
		return () => clearTimeout(timer);
	});

	const searchQuery = useSearchResults(() => debouncedQuery);
	const results = $derived(searchQuery.data ?? []);
	const isLoading = $derived(
		debouncedQuery.trim().length > 0 && (searchQuery.isFetching || query !== debouncedQuery)
	);
	const directName = $derived(validatePackageName(query));
	const showDirect = $derived(
		directName !== null &&
			!results.some((result) => result.project === directName) &&
			!isLoading &&
			!searchQuery.isPending
	);
	const hasQuery = $derived(query.trim().length > 0);

	function handleValueChange(value: string): void {
		const name = validatePackageName(value);
		if (!name) return;
		open = false;
		query = '';
		debouncedQuery = '';
		selectedValue = '';
		resetKey += 1;
		if (onSelect) {
			onSelect(name);
		} else {
			void goto(resolve('/packages/[name]', { name }));
		}
	}

	function handleInputKeydown(event: KeyboardEvent): void {
		if (event.key !== 'Enter') return;
		const input = event.currentTarget as HTMLInputElement;
		// If bits-ui already has a highlighted item, let it handle Enter. Otherwise open the
		// top search hit, or a valid direct package name when search has no hits.
		if (input.getAttribute('aria-activedescendant')) return;
		const target = results[0]?.project ?? directName;
		if (!target) return;
		event.preventDefault();
		handleValueChange(target);
	}
</script>

<div class="combobox-root">
	{#key resetKey}
		<Combobox.Root
			type="single"
			bind:value={selectedValue}
			bind:open
			onValueChange={handleValueChange}
			onOpenChange={(nextOpen) => {
				open = nextOpen;
			}}
		>
			<div class="relative">
				<span class="combobox-icon">
					<Icon name="search" size={variant === 'compact' ? 15 : 17} />
				</span>
				<Combobox.Input
					id={inputId}
					class="combobox-input {variant === 'compact' ? 'combobox-input-compact' : ''}"
					{placeholder}
					aria-label={placeholder}
					autocomplete="off"
					spellcheck={false}
					autofocus={autoFocus}
					oninput={(event) => {
						query = event.currentTarget.value;
						open = query.trim().length > 0;
					}}
					onkeydown={handleInputKeydown}
				/>
			</div>
			<Combobox.Portal>
				<Combobox.Content class="combobox-content" sideOffset={8}>
					<Combobox.Viewport>
						{#if !hasQuery}
							<div class="combobox-empty">Start typing a package name.</div>
						{:else}
							{#each results as result (result.project)}
								<Combobox.Item value={result.project} label={result.project} class="combobox-item">
									{#snippet children({ selected })}
										<span class="flex min-w-0 items-center gap-2">
											<span class="truncate font-medium">{result.project}</span>
											{#if selected}
												<Icon name="check" size={14} />
											{/if}
										</span>
										<span class="combobox-meta">{formatCompact(result.downloads)} dl</span>
									{/snippet}
								</Combobox.Item>
							{/each}

							{#if showDirect && directName}
								<div class="combobox-footer">
									<Combobox.Item
										value={directName}
										label={`Open ${directName}`}
										class="combobox-item"
									>
										<span class="truncate">Open <span class="mono">{directName}</span></span>
										<span class="combobox-meta">direct</span>
									</Combobox.Item>
								</div>
							{/if}

							{#if isLoading && results.length === 0 && !showDirect}
								<div class="combobox-empty">Searching ClickPy…</div>
							{:else if searchQuery.isError && results.length === 0 && !showDirect}
								<div class="combobox-empty">
									Search is unavailable right now. You can still open a package directly by typing
									its exact name.
								</div>
							{:else if !isLoading && !searchQuery.isError && results.length === 0 && !showDirect}
								<div class="combobox-empty">No matching PyPI packages.</div>
							{/if}

							{#if isLoading && results.length > 0}
								<div class="combobox-empty">Updating results…</div>
							{/if}
						{/if}
					</Combobox.Viewport>
				</Combobox.Content>
			</Combobox.Portal>
		</Combobox.Root>
	{/key}
</div>
