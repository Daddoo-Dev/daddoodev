<script lang="ts">
	import type { QueryOutcome } from '$lib/cryptid/query';
	import type { FieldNotes, ResultTable } from '$lib/cryptid/types';
	import ResultsTable from './ResultsTable.svelte';

	let {
		notes,
		open,
		ready,
		onopen,
		ontry
	}: {
		notes: FieldNotes;
		open: boolean;
		ready: boolean;
		onopen: (open: boolean) => void;
		ontry: (sql: string) => QueryOutcome;
	} = $props();

	let exampleTable = $state<ResultTable | null>(null);
	let exampleError = $state('');

	function tryExample(sql: string) {
		const outcome = ontry(sql);
		exampleTable = outcome.table;
		exampleError = outcome.error ?? '';
	}
</script>

<details
	class="cdb-notes"
	{open}
	ontoggle={(event) => {
		const next = event.currentTarget.open;
		if (next !== open) onopen(next);
	}}
>
	<summary>Field Notes</summary>
	<p class="cdb-notes__tools">New tools: {notes.tools}</p>
	{#if notes.order}
		<p class="cdb-notes__order">{notes.order}</p>
	{/if}
	{#each notes.items as item (item.name)}
		<section class="cdb-notes__item">
			<h3>{item.name}</h3>
			<p>{item.text}</p>
			{#each item.examples as example (example.sql)}
				<div class="cdb-example">
					<pre>{example.sql}</pre>
					<button
						class="cdb-button cdb-button--quiet"
						type="button"
						disabled={!ready}
						onclick={() => tryExample(example.sql)}
					>
						Try it
					</button>
				</div>
			{/each}
		</section>
	{/each}
	{#if exampleError}
		<p class="cdb-feedback is-bad" role="status">{exampleError}</p>
	{/if}
	{#if exampleTable}
		<p class="cdb-notes__tools">Example result. This is not your answer.</p>
		<ResultsTable table={exampleTable} />
	{/if}
</details>
