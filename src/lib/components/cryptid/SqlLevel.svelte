<script lang="ts">
	import type { QueryOutcome } from '$lib/cryptid/query';
	import type { FieldNotes, HintTiers, ResultTable } from '$lib/cryptid/types';
	import ClerkFavor from './ClerkFavor.svelte';
	import FieldNotesPanel from './FieldNotes.svelte';
	import ResultsTable from './ResultsTable.svelte';
	import ScratchPad from './ScratchPad.svelte';
	import WorkFeedback from './WorkFeedback.svelte';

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
		feedback,
		tone,
		opener,
		onvalue,
		onrun,
		onhint,
		onnotes,
		ontry,
		onevidence,
		onpin,
		oncard,
		cardId = ''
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
		feedback: string;
		tone: 'idle' | 'ok' | 'bad';
		opener: string;
		onvalue: (value: string) => void;
		onrun: () => void;
		onhint: () => void;
		onnotes: (open: boolean) => void;
		ontry: (sql: string) => QueryOutcome;
		onevidence: (sql: string) => QueryOutcome;
		onpin?: () => void;
		oncard?: () => void;
		cardId?: string;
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
			{hintTier === 0 ? 'Ask the Clerk' : `Favor ${hintTier}/3`}
		</button>
		<button
			class="cdb-button cdb-button--quiet"
			type="button"
			onclick={() => (scratchOpen = !scratchOpen)}
		>
			{scratchOpen ? 'Leave the Evidence Room' : 'The Evidence Room'}
		</button>
		<p class="cdb-actions__note">
			Ctrl+Enter runs the query. Asking the clerk does not count against the case.
		</p>
	</div>
	<WorkFeedback {feedback} {tone} {opener} />
	<ClerkFavor {hints} tier={hintTier} />
	{#if cardId && hintTier >= 2 && oncard}
		<button class="cdb-button cdb-button--quiet" type="button" onclick={oncard}>
			Open that Field Notebook card
		</button>
	{/if}
	{#if solved}
		<p class="cdb-why">{why}</p>
	{/if}
	{#if scratchOpen}
		<ScratchPad {ready} onrun={onevidence} />
	{/if}
	{#if result}
		{#if onpin}
			<button class="cdb-button cdb-button--quiet" type="button" onclick={onpin}
				>Pin to case file</button
			>
		{/if}
		<ResultsTable table={result} />
	{/if}
</div>
