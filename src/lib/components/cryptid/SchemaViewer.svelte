<script lang="ts">
	import type { FilingSlot } from '$lib/cryptid/clauses';
	import type { SchemaTable } from '$lib/cryptid/types';
	import ResultsTable from './ResultsTable.svelte';

	let {
		tables,
		clauses,
		cheatOpen,
		oncheat
	}: {
		tables: SchemaTable[];
		clauses: FilingSlot[];
		cheatOpen: boolean;
		oncheat: () => void;
	} = $props();
</script>

<aside class="cdb-schema" aria-label="Schema">
	<div class="cdb-cheat">
		<button class="cdb-button cdb-button--quiet" type="button" onclick={oncheat}>
			{cheatOpen ? 'Hide filing order' : 'Filing order'}
		</button>
		{#if cheatOpen}
			<p class="cdb-notes__order">Each box is stamped when that clause is on the case.</p>
			<ol class="cdb-file">
				{#each clauses as clause (clause.name)}
					<li class={['cdb-file__box', { 'is-stamped': clause.learned }]}>
						{#if clause.learned}
							<span class="cdb-handbook-stamp">Filed</span>
							<code>{clause.name}</code>
							<span>{clause.text}</span>
						{:else}
							<span>Not filed</span>
						{/if}
					</li>
				{/each}
			</ol>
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
