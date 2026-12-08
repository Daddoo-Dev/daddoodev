<script lang="ts">
	import { bureauCases, caseUnlocked, rankTitle, type BureauCase } from '$lib/cryptid/cases';
	import type { NotebookCard } from '$lib/cryptid/notebook';
	import type { ThemeChoice } from '$lib/cryptid/types';
	import Notebook from './Notebook.svelte';

	let {
		closed,
		cards,
		seen,
		theme,
		onopen,
		ontheme,
		onseen
	}: {
		closed: string[];
		cards: NotebookCard[];
		seen: string[];
		theme: ThemeChoice;
		onopen: (id: string) => void;
		ontheme: () => void;
		onseen: (ids: string[]) => void;
	} = $props();

	let notebookOpen = $state(false);
	let rank = $derived(rankTitle(closed.length));
	let badge = $derived(cards.filter((card) => !seen.includes(card.id)).length);

	function openNotebook() {
		notebookOpen = true;
		const next = [...new Set([...seen, ...cards.map((card) => card.id)])];
		if (next.length !== seen.length) onseen(next);
	}

	function folderOpen(item: BureauCase): boolean {
		return item.playable && caseUnlocked(item, closed);
	}
</script>

<div class="cdb" data-theme={theme === 'system' ? undefined : theme}>
	<header class="cdb-top">
		<div>
			<p class="cdb-kicker">Cryptid Data Bureau</p>
			<h1>Case Board</h1>
			<p class="cdb-intro">Agent rank: {rank}</p>
		</div>
		<div class="cdb-top__actions">
			<button class="cdb-button cdb-button--quiet" type="button" onclick={openNotebook}>
				Field Notebook
				{#if badge > 0}<span class="cdb-badge">{badge}</span>{/if}
			</button>
			<button class="cdb-button cdb-button--quiet" type="button" onclick={ontheme}
				>Toggle theme</button
			>
			<a class="cdb-button cdb-button--quiet" href="/#lab">Back to the lab</a>
		</div>
	</header>

	{#if notebookOpen}
		<Notebook {cards} onclose={() => (notebookOpen = false)} />
	{/if}

	<ul class="cdb-board">
		{#each bureauCases as item (item.id)}
			<li class="cdb-folder">
				<p class="cdb-kicker">Case {item.number}</p>
				{#if folderOpen(item)}
					<h2>{item.title}</h2>
					<p>{item.blurb}</p>
					{#if closed.includes(item.id)}
						<ul class="cdb-stamps">
							<li class="is-stamped">Case closed</li>
						</ul>
					{/if}
					<button class="cdb-button" type="button" onclick={() => onopen(item.id)}
						>Open the file</button
					>
				{:else}
					<h2>CLASSIFIED</h2>
				{/if}
			</li>
		{/each}
	</ul>
</div>
