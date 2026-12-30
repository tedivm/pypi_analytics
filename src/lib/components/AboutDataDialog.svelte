<script lang="ts">
	import { Dialog } from 'bits-ui';
	import Icon from './Icon.svelte';
	import {
		ATTRIBUTION_DATA,
		ATTRIBUTION_INDEPENDENT,
		CLICKHOUSE_URL,
		CLICKPY_URL,
		COUNTING_CHANGE_DATE,
		COUNTING_CHANGE_TEXT,
		MIRROR_NOTE,
		PYPI_URL
	} from '#lib/constants.js';

	let { open = $bindable(false) }: { open?: boolean } = $props();
</script>

<Dialog.Root bind:open>
	<Dialog.Portal>
		<Dialog.Overlay class="dialog-overlay" />
		<Dialog.Content class="dialog-content">
			<div class="flex items-start justify-between gap-4">
				<div>
					<Dialog.Title class="dialog-title">About this data</Dialog.Title>
					<Dialog.Description class="dialog-desc">
						Where the numbers come from, how to read them, and how this site tries to be a good
						guest.
					</Dialog.Description>
				</div>
				<Dialog.Close class="icon-btn" aria-label="Close dialog">
					<Icon name="close" size={17} />
				</Dialog.Close>
			</div>

			<div class="dialog-section">
				<h3>Sources & credit</h3>
				<p>
					{ATTRIBUTION_DATA}
				</p>
				<p class="mt-2">
					<a class="link" href={CLICKPY_URL} target="_blank" rel="noopener noreferrer">ClickPy</a>
					·
					<a class="link" href={CLICKHOUSE_URL} target="_blank" rel="noopener noreferrer">
						ClickHouse
					</a>
					· <a class="link" href={PYPI_URL} target="_blank" rel="noopener noreferrer">PyPI</a>
				</p>
				<p class="mt-2 font-medium">{ATTRIBUTION_INDEPENDENT}</p>
			</div>

			<div class="dialog-section">
				<h3>Freshness & coverage</h3>
				<ul>
					<li>
						The ClickPy dataset is refreshed daily and covers PyPI download history from 2016-01-22
						to the latest completed day. Each package page shows a “Data as of” date.
					</li>
					<li>Granularity is daily; there is no hourly download data.</li>
					<li>
						{MIRROR_NOTE}
					</li>
					<li>
						Metadata and release dates come from the PyPI JSON API and may lag behind the download
						dataset.
					</li>
				</ul>
			</div>

			<div class="dialog-section">
				<h3>Reading the numbers</h3>
				<ul>
					<li>
						<strong>{COUNTING_CHANGE_DATE}: counting change.</strong>
						{COUNTING_CHANGE_TEXT}
					</li>
					<li>
						Country attribution is derived from network geolocation; some downloads have unknown
						origin and are grouped as “Unknown”.
					</li>
					<li>
						Package names are normalized per PEP 503 (lowercase, runs of hyphens, underscores, and
						dots become a single hyphen).
					</li>
					<li>
						Shareable links are view-state snapshots: they reopen the same packages, range, and
						controls against the latest daily data; they do not freeze numbers.
					</li>
				</ul>
			</div>

			<div class="dialog-section">
				<h3>Good citizenship</h3>
				<ul>
					<li>
						This is a static site with no backend. Your browser queries ClickHouse's public ClickPy
						demo endpoint directly.
					</li>
					<li>
						Responses are cached in your browser for a few hours, identical in-flight requests are
						deduplicated, searches are debounced, and concurrent queries are capped at three.
					</li>
					<li>
						Only bounded, read-only queries are sent. There is no scraping, crawling, or bulk
						export. If the shared endpoint is unavailable, the site shows an error and waits for you
						to retry.
					</li>
				</ul>
			</div>
		</Dialog.Content>
	</Dialog.Portal>
</Dialog.Root>
