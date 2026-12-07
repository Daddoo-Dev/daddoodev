<script lang="ts">
	import { drawChart } from '$lib/cryptid/chart';
	import { gradeChart } from '$lib/cryptid/gradeChart';
	import type { ChartChoice, ChartLevel, ChartRow } from '$lib/cryptid/types';

	let {
		level,
		rows,
		choice,
		hintOpen,
		whyVisible,
		onchoice,
		onhint,
		onresult
	}: {
		level: ChartLevel;
		rows: ChartRow[];
		choice: ChartChoice;
		hintOpen: boolean;
		whyVisible: boolean;
		onchoice: (choice: ChartChoice) => void;
		onhint: () => void;
		onresult: (outcome: { ok: boolean; message: string }) => void;
	} = $props();

	let host: HTMLDivElement | undefined = $state();
	let drawing = $state(false);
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
		<button class="cdb-button cdb-button--quiet" type="button" onclick={onhint}>Hint</button>
	</div>
	{#if hintOpen}
		<p class="cdb-note">{level.hint}</p>
	{/if}
	{#if whyVisible}
		<p class="cdb-why">{level.why}</p>
	{/if}
	<div class="cdb-chart" bind:this={host}></div>
</div>
