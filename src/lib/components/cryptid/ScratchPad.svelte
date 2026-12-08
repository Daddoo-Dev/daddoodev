<script lang="ts">
	import { nextOpener } from '$lib/cryptid/openers';
	import type { QueryOutcome } from '$lib/cryptid/query';
	import type { ResultTable } from '$lib/cryptid/types';
	import ResultsTable from './ResultsTable.svelte';
	import WorkFeedback from './WorkFeedback.svelte';

	let { ready, onrun }: { ready: boolean; onrun: (sql: string) => QueryOutcome } = $props();

	let sql = $state('SELECT * FROM witnesses LIMIT 5');
	let table = $state<ResultTable | null>(null);
	let error = $state('');
	let opener = $state('');

	function run() {
		const outcome = onrun(sql);
		table = outcome.table;
		error = outcome.error ?? '';
		opener = error ? nextOpener() : '';
	}

	function onKeydown(event: KeyboardEvent) {
		if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
			event.preventDefault();
			run();
		}
	}
</script>

<div class="cdb-scratch">
	<label class="cdb-editor-label" for="cdb-scratch">The Evidence Room</label>
	<p class="cdb-notes__tools">Any SELECT. The clerk does not grade it, and it does not count as an attempt.</p>
	<textarea
		id="cdb-scratch"
		class="cdb-editor cdb-editor--scratch"
		spellcheck="false"
		autocomplete="off"
		bind:value={sql}
		onkeydown={onKeydown}
	></textarea>
	<button class="cdb-button" type="button" onclick={run} disabled={!ready}>Check the evidence</button>
	{#if error}
		<WorkFeedback feedback={error} tone="bad" {opener} />
	{/if}
	{#if table}
		<ResultsTable table={table} caption="Evidence" />
	{/if}
</div>
