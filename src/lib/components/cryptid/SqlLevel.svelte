<script lang="ts">
	import type { QueryOutcome } from '$lib/cryptid/query';
	import type { FieldNotes, HintTiers, ResultTable } from '$lib/cryptid/types';
	import FieldNotesPanel from './FieldNotes.svelte';
	import ResultsTable from './ResultsTable.svelte';
	import ScratchPad from './ScratchPad.svelte';

	let {
		levelId,
		value,
		notes,
		notesOpen,
		hints,
		hintTier,
		why,
		solved,
		ready,
		running,
		result,
		onvalue,
		onrun,
		onhint,
		onnotes,
		ontry
	}: {
		levelId: string;
		value: string;
		notes: FieldNotes;
		notesOpen: boolean;
		hints: HintTiers;
		hintTier: number;
		why: string;
		solved: boolean;
		ready: boolean;
		running: boolean;
		result: ResultTable | null;
		onvalue: (value: string) => void;
		onrun: () => void;
		onhint: () => void;
		onnotes: (open: boolean) => void;
		ontry: (sql: string) => QueryOutcome;
	} = $props();

	let scratchOpen = $state(false);

	function onKeydown(event: KeyboardEvent) {
		if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
			event.preventDefault();
			onrun();
		}
	}
</script>

<div class="cdb-work">
	{#key levelId}
		<FieldNotesPanel {notes} open={notesOpen} {ready} onopen={onnotes} {ontry} />
	{/key}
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
		<button class="cdb-button cdb-button--quiet" type="button" onclick={onhint}>
			{hintTier === 0 ? 'Hint' : `Hint ${hintTier}/3`}
		</button>
		<button
			class="cdb-button cdb-button--quiet"
			type="button"
			onclick={() => (scratchOpen = !scratchOpen)}
		>
			{scratchOpen ? 'Hide scratch' : 'Scratch'}
		</button>
		<p class="cdb-actions__note">Ctrl+Enter runs the query.</p>
	</div>
	{#if hintTier >= 1}
		<p class="cdb-note"><span class="cdb-kicker">Hint 1</span> {hints.nudge}</p>
	{/if}
	{#if hintTier >= 2}
		<p class="cdb-note"><span class="cdb-kicker">Hint 2</span> {hints.pattern}</p>
	{/if}
	{#if hintTier >= 3}
		<div class="cdb-note">
			<span class="cdb-kicker">Hint 3</span>
			<pre class="cdb-example__sql">{hints.skeleton}</pre>
		</div>
	{/if}
	{#if solved}
		<p class="cdb-why">{why}</p>
	{/if}
	{#if scratchOpen}
		<ScratchPad {ready} onrun={ontry} />
	{/if}
	{#if result}
		<ResultsTable table={result} />
	{/if}
</div>
