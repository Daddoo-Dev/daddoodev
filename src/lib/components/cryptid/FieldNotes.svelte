<script lang="ts">
	import { nextOpener } from '$lib/cryptid/openers';
	import type { QueryOutcome } from '$lib/cryptid/query';
	import type { FieldNotes, ResultTable } from '$lib/cryptid/types';
	import ResultsTable from './ResultsTable.svelte';
	import WorkFeedback from './WorkFeedback.svelte';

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
	let exampleOpener = $state('');

	function tryExample(sql: string) {
		const outcome = ontry(sql);
		exampleTable = outcome.table;
		exampleError = outcome.error ?? '';
		exampleOpener = exampleError ? nextOpener() : '';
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
	<summary>Bureau Handbook</summary>
	<p class="cdb-notes__tools">New tools: {notes.tools}</p>
	{#if notes.order}
		<p class="cdb-notes__order">{notes.order}</p>
	{/if}
	{#each notes.items as item (item.name)}
		<section class="cdb-notes__item">
			<p class="cdb-handbook-stamp">New tool acquired: {item.name}</p>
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
						Test it on the evidence
					</button>
				</div>
			{/each}
		</section>
	{/each}
	{#if exampleError}
		<WorkFeedback feedback={exampleError} tone="bad" opener={exampleOpener} />
	{/if}
	{#if exampleTable}
		<p class="cdb-notes__tools">Example result. This is not your answer.</p>
		<ResultsTable table={exampleTable} />
	{/if}
</details>
