<script lang="ts">
	import type { SchemaTable } from '$lib/cryptid/types';

	let { tables }: { tables: SchemaTable[] } = $props();
</script>

<aside class="cdb-schema" aria-label="Schema">
	<h2>Schema</h2>
	{#each tables as table (table.name)}
		<section class="cdb-schema__table">
			<h3>
				<code>{table.name}</code>
				<span class="cdb-schema__kind">{table.kind}</span>
			</h3>
			{#if table.blurb}
				<p>{table.blurb}</p>
			{/if}
			<ul>
				{#each table.columns as column (column.name)}
					<li>
						<code>{column.name}</code>
						{#if column.type}
							<span>{column.type}</span>
						{/if}
					</li>
				{/each}
			</ul>
		</section>
	{/each}
</aside>
