<script lang="ts">
	import ResultsTable from './ResultsTable.svelte';
	import type { ResultTable } from '$lib/cryptid/types';

	let {
		value,
		hint,
		hintOpen,
		why,
		solved,
		ready,
		running,
		result,
		onvalue,
		onrun,
		onhint
	}: {
		value: string;
		hint: string;
		hintOpen: boolean;
		why: string;
		solved: boolean;
		ready: boolean;
		running: boolean;
		result: ResultTable | null;
		onvalue: (value: string) => void;
		onrun: () => void;
		onhint: () => void;
	} = $props();

	function onKeydown(event: KeyboardEvent) {
		if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
			event.preventDefault();
			onrun();
		}
	}
</script>

<div class="cdb-work">
	<label class="cdb-editor-label" for="cdb-sql">SQL</label>
	<textarea
		id="cdb-sql"
		class="cdb-editor"
		spellcheck="false"
		autocomplete="off"
		{value}
		oninput={(event) => onvalue(event.currentTarget.value)}
		onkeydown={onKeydown}
	></textarea>
	<div class="cdb-actions">
		<button class="cdb-button" type="button" onclick={onrun} disabled={!ready || running}>
			{running ? 'Running' : 'Run'}
		</button>
		<button class="cdb-button cdb-button--quiet" type="button" onclick={onhint}>Hint</button>
		<p class="cdb-actions__note">Ctrl+Enter runs the query.</p>
	</div>
	{#if hintOpen}
		<p class="cdb-note">{hint}</p>
	{/if}
	{#if solved}
		<p class="cdb-why">{why}</p>
	{/if}
	{#if result}
		<ResultsTable table={result} />
	{/if}
</div>
