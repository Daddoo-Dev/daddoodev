<script lang="ts">
	import type { NotebookCard } from '$lib/cryptid/notebook';

	let {
		cards,
		onclose
	}: {
		cards: NotebookCard[];
		onclose: () => void;
	} = $props();
</script>

<section class="cdb-notebook" aria-label="Field Notebook">
	<h2>Field Notebook</h2>
	{#if cards.length === 0}
		<p class="cdb-note">
			The notebook is empty. Cards land here the first time a tool hits the desk.
		</p>
	{/if}
	{#each cards as card (card.id)}
		<article class="cdb-note" id={`cdb-card-${card.id}`}>
			<p class="cdb-kicker">{card.title}</p>
			<h3>What it does</h3>
			<p>{card.does}</p>
			<h3>Picture it</h3>
			<p>{card.picture}</p>
			<h3>Example</h3>
			<pre class="cdb-example__sql">{card.example}</pre>
			<h3>Common mistake</h3>
			<p>{card.mistake}</p>
			{#if card.order}
				<p class="cdb-notes__order">{card.order}</p>
			{/if}
		</article>
	{/each}
	<button class="cdb-button cdb-button--quiet" type="button" onclick={onclose}
		>Close the notebook</button
	>
</section>
