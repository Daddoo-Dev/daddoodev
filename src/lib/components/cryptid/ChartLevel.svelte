<script lang="ts">
	import { drawChart } from '$lib/cryptid/chart';
	import { gradeChart } from '$lib/cryptid/gradeChart';
	import type { QueryOutcome } from '$lib/cryptid/query';
	import type { ChartChoice, ChartLevel, ChartRow } from '$lib/cryptid/types';
	import ClerkFavor from './ClerkFavor.svelte';
	import FieldNotesPanel from './FieldNotes.svelte';
	import ScratchPad from './ScratchPad.svelte';
	import WorkFeedback from './WorkFeedback.svelte';

	let {
		level,
		rows,
		choice,
		notesOpen,
		hintTier,
		whyVisible,
		ready,
		feedback,
		tone,
		opener,
		onchoice,
		onhint,
		onnotes,
		ontry,
		onevidence,
		onresult
	}: {
		level: ChartLevel;
		rows: ChartRow[];
		choice: ChartChoice;
		notesOpen: boolean;
		hintTier: number;
		whyVisible: boolean;
		ready: boolean;
		feedback: string;
		tone: 'idle' | 'ok' | 'bad';
		opener: string;
		onchoice: (choice: ChartChoice) => void;
		onhint: () => void;
		onnotes: (open: boolean) => void;
		ontry: (sql: string) => QueryOutcome;
		onevidence: (sql: string) => QueryOutcome;
		onresult: (outcome: { ok: boolean; message: string }) => void;
	} = $props();

	let host: HTMLDivElement | undefined = $state();
	let drawing = $state(false);
	let scratchOpen = $state(false);
	const marks = [
		{ id: 'line', label: 'Line' },
		{ id: 'bar', label: 'Bar' },
		{ id: 'dot', label: 'Dot' }
	] as const;

	async function drawWrong() {
		if (!host || !choice.x || !choice.y) return;
		try {
			await drawChart(host, rows, choice);
		} catch {
			host.replaceChildren();
		}
	}

	async function check() {
		const grade = gradeChart(choice, level);
		if (!grade.ok) {
			onresult(grade);
			drawing = true;
			await drawWrong();
			drawing = false;
			return;
		}
		if (!host) {
			onresult({ ok: true, message: 'That chart answers the question.' });
			return;
		}
		drawing = true;
		try {
			await drawChart(host, rows, choice);
			onresult({ ok: true, message: 'That chart answers the question.' });
		} catch {
			onresult({
				ok: false,
				message: 'That combination could not be drawn. Try a different pair of fields.'
			});
			host.replaceChildren();
		} finally {
			drawing = false;
		}
	}
</script>

<div class="cdb-work">
	{#key level.id}
		<FieldNotesPanel
			notes={level.notes}
			open={notesOpen}
			{ready}
			onopen={onnotes}
			{ontry}
		/>
	{/key}
	<fieldset class="cdb-marks">
		<legend>Chart type</legend>
		{#each marks as mark (mark.id)}
			<label class="cdb-choice">
				<input
					type="radio"
					name="cdb-mark"
					value={mark.id}
					checked={choice.mark === mark.id}
					onchange={() => onchoice({ ...choice, mark: mark.id })}
				/>
				{mark.label}
			</label>
		{/each}
	</fieldset>
	<div class="cdb-fields">
		<label>
			Horizontal
			<select
				value={choice.x}
				onchange={(event) => onchoice({ ...choice, x: event.currentTarget.value })}
			>
				<option value="">Choose a field</option>
				{#each level.fields as field (field.name)}
					<option value={field.name}>{field.label}</option>
				{/each}
			</select>
		</label>
		<label>
			Vertical
			<select
				value={choice.y}
				onchange={(event) => onchoice({ ...choice, y: event.currentTarget.value })}
			>
				<option value="">Choose a field</option>
				{#each level.fields as field (field.name)}
					<option value={field.name}>{field.label}</option>
				{/each}
			</select>
		</label>
		<label>
			Series
			<select
				value={choice.series}
				onchange={(event) => onchoice({ ...choice, series: event.currentTarget.value })}
			>
				<option value="">None</option>
				{#each level.fields as field (field.name)}
					<option value={field.name}>{field.label}</option>
				{/each}
			</select>
		</label>
	</div>
	<div class="cdb-actions">
		<button class="cdb-button" type="button" onclick={check} disabled={drawing}>
			{drawing ? 'Drawing' : 'Check chart'}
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
		<p class="cdb-actions__note">Asking the clerk does not count against the case.</p>
	</div>
	<WorkFeedback {feedback} {tone} {opener} />
	<ClerkFavor hints={level.hints} tier={hintTier} />
	{#if whyVisible}
		<p class="cdb-why">{level.why}</p>
	{/if}
	<div class="cdb-chart" bind:this={host}></div>
	{#if scratchOpen}
		<ScratchPad {ready} onrun={onevidence} />
	{/if}
</div>
