<script lang="ts">
	import {
		ATTRIBUTION_INDEPENDENT,
		CLICKHOUSE_URL,
		CLICKPY_URL,
		PYPI_URL,
		SOURCE_REPO_URL
	} from '#lib/constants.js';

	let { onAbout }: { onAbout: () => void } = $props();
</script>

<footer class="footer">
	<div class="container-page">
		<div class="footer-grid">
			<div>
				<div class="footer-title">Data & credit</div>
				<p class="footer-text">
					Download statistics are provided by ClickHouse's public ClickPy dataset (<a
						class="link"
						href={CLICKPY_URL}
						target="_blank"
						rel="noopener noreferrer"
					>
						clickpy.clickhouse.com
					</a>), sourced from PyPI's public BigQuery export. Package metadata and release dates come
					from the
					<a class="link" href={PYPI_URL} target="_blank" rel="noopener noreferrer">
						PyPI JSON API
					</a>. {ATTRIBUTION_INDEPENDENT}
				</p>
				<div class="footer-links">
					<a href={CLICKPY_URL} target="_blank" rel="noopener noreferrer">ClickPy dataset</a>
					<a href={CLICKHOUSE_URL} target="_blank" rel="noopener noreferrer">ClickHouse</a>
					<a href={PYPI_URL} target="_blank" rel="noopener noreferrer">PyPI</a>
					{#if SOURCE_REPO_URL}
						<a href={SOURCE_REPO_URL} target="_blank" rel="noopener noreferrer">Source code</a>
					{/if}
					<button type="button" onclick={onAbout}>About this data</button>
				</div>
			</div>
			<div>
				<div class="footer-title">A polite guest</div>
				<p class="footer-text">
					ClickHouse's public ClickPy demo endpoint is shared community infrastructure. This site
					caches responses locally, limits concurrent queries, and never scrapes the dataset. Data
					updates daily; some numbers reflect mirror traffic and PyPI's 2026-08-24 counting change.
				</p>
			</div>
		</div>
	</div>
</footer>
