<script lang="ts">
	import type { AccuseLevel, CasePin } from '$lib/cryptid/types';

	let {
		level,
		pins,
		solved,
		onfile
	}: {
		level: AccuseLevel;
		pins: CasePin[];
		solved: boolean;
		onfile: () => void;
	} = $props();

	let picks = $state<Record<string, string>>({});
	let dialogue = $state('');

	function choose(id: string, value: string) {
		picks[id] = value;
	}

	function fileAccusation() {
		const missing = level.slots.find((slot) => !picks[slot.id]);
		if (missing) {
			dialogue = 'Pick a suspect, a motive, and the key evidence.';
			return;
		}
		const wrong = level.slots.find((slot) => picks[slot.id] !== slot.correct);
		if (wrong) {
			dialogue = wrong.lines[picks[wrong.id]] ?? wrong.fallback;
			return;
		}
		const unpinned = level.slots.find((slot) => !slot.backedBy(pins));
		if (unpinned) {
			dialogue = unpinned.pinHint;
			return;
		}
		dialogue = '';
		onfile();
	}
</script>

<div class="cdb-work">
	{#if solved}
		<ul class="cdb-stamps" aria-label="Case closed">
			<li class="is-stamped">Case closed</li>
		</ul>
		<p class="cdb-why">{level.closedLine}</p>
		<p class="cdb-why">{level.lesson}</p>
	{:else}
		<p class="cdb-task">Each slot has to match a result you pinned to the case file.</p>
		<div class="cdb-slots">
			{#each level.slots as slot (slot.id)}
				<label class="cdb-editor-label" for={`cdb-slot-${slot.id}`}>
					{slot.label}
					<select
						id={`cdb-slot-${slot.id}`}
						value={picks[slot.id] ?? ''}
						onchange={(event) => choose(slot.id, event.currentTarget.value)}
					>
						<option value="">Choose</option>
						{#each slot.choices as choice (choice.id)}
							<option value={choice.id}>{choice.label}</option>
						{/each}
					</select>
				</label>
			{/each}
		</div>
		<button class="cdb-button" type="button" onclick={fileAccusation}>File the accusation</button>
		{#if dialogue}
			<p class="cdb-note">{dialogue}</p>
		{/if}
	{/if}
</div>
