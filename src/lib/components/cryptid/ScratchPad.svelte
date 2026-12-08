<script lang="ts">
	import type { QueryOutcome } from '$lib/cryptid/query';
	import type { ResultTable } from '$lib/cryptid/types';
	import ResultsTable from './ResultsTable.svelte';

	let { ready, onrun }: { ready: boolean; onrun: (sql: string) => QueryOutcome } = $props();

	let sql = $state('SELECT * FROM witnesses LIMIT 5');
	let table = $state<ResultTable | null>(null);
	let error = $state('');

	function run() {
		const outcome = onrun(sql);
		table = outcome.table;
		error = outcome.error ?? '';
	}

	function onKeydown(event: KeyboardEvent) {
		if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
			event.preventDefault();
			run();
		}
	}
</script>

<div class="cdb-scratch">
	<label class="cdb-editor-label" for="cdb-scratch">Scratch</label>
	<p class="cdb-notes__tools">Any SELECT. Not graded, and it does not count as an attempt.</p>
	<textarea
		id="cdb-scratch"
		class="cdb-editor cdb-editor--scratch"
		spellcheck="false"
		autocomplete="off"
		bind:value={sql}
		onkeydown={onKeydown}
	></textarea>
	<button class="cdb-button" type="button" onclick={run} disabled={!ready}>Run scratch</button>
	{#if error}
		<p class="cdb-feedback is-bad" role="status">{error}</p>
	{/if}
	{#if table}
		<ResultsTable table={table} caption="Scratch results" />
	{/if}
</div>
