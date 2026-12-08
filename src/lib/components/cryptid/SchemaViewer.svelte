<script lang="ts">
	import type { ClauseCard } from '$lib/cryptid/clauses';
	import type { SchemaTable } from '$lib/cryptid/types';
	import ResultsTable from './ResultsTable.svelte';

	let {
		tables,
		clauses,
		cheatOpen,
		oncheat
	}: {
		tables: SchemaTable[];
		clauses: ClauseCard[];
		cheatOpen: boolean;
		oncheat: () => void;
	} = $props();
</script>

<aside class="cdb-schema" aria-label="Schema">
	<div class="cdb-cheat">
		<button class="cdb-button cdb-button--quiet" type="button" onclick={oncheat}>
			{cheatOpen ? 'Hide cheat sheet' : 'Cheat sheet'}
		</button>
		{#if cheatOpen}
			<p class="cdb-notes__order">SELECT … FROM … JOIN … ON … WHERE … GROUP BY … ORDER BY</p>
			<ul class="cdb-cheat__list">
				{#each clauses as clause (clause.name)}
					<li>
						<code>{clause.name}</code>
						<span>{clause.text}</span>
					</li>
				{/each}
			</ul>
		{/if}
	</div>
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
			<details class="cdb-peek">
				<summary>Peek</summary>
				<ResultsTable table={table.sample} caption="Three sample rows" />
			</details>
		</section>
	{/each}
</aside>
