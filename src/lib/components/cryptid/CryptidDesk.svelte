<script lang="ts">
	import { onMount } from 'svelte';
	import { loadBureau, saveBureau, type BureauMeta } from '$lib/cryptid/bureau';
	import { desks, closedCaseIds, unlockedCards } from '$lib/cryptid/cases';
	import type { NotebookCard } from '$lib/cryptid/notebook';
	import { loadProgress, saveProgress } from '$lib/cryptid/progress';
	import type { ThemeChoice } from '$lib/cryptid/types';
	import Bureau from './Bureau.svelte';
	import CaseBoard from './CaseBoard.svelte';

	let booting = $state(true);
	let caseId = $state('');
	let theme = $state<ThemeChoice>('system');
	let meta = $state<BureauMeta>({ pins: [], notebookSeen: [] });
	let closed = $state<string[]>([]);
	let cards = $state<NotebookCard[]>([]);

	function refresh() {
		meta = loadBureau();
		closed = closedCaseIds();
		cards = unlockedCards();
	}

	function setTheme(next: ThemeChoice) {
		theme = next;
		const stored = loadBureau();
		saveBureau({ ...stored, theme: next });
		const case1 = loadProgress();
		if (case1.theme !== next) {
			case1.theme = next;
			saveProgress(case1);
		}
		meta = loadBureau();
	}

	function toggleTheme() {
		const resolved =
			theme === 'system'
				? window.matchMedia('(prefers-color-scheme: light)').matches
					? 'light'
					: 'dark'
				: theme;
		setTheme(resolved === 'dark' ? 'light' : 'dark');
	}

	onMount(() => {
		const stored = loadBureau();
		const caseTheme = loadProgress().theme;
		theme = stored.theme ?? caseTheme;
		if (stored.theme !== theme) saveBureau({ ...stored, theme });
		refresh();
		booting = false;
	});
</script>

{#if booting}
	<div class="cdb">
		<div class="cdb-boot">
			<p class="cdb-kicker">Cryptid Data Bureau</p>
			<h1>Case Board</h1>
			<p class="cdb-boot__line">Pulling the file…</p>
		</div>
	</div>
{:else if caseId && desks[caseId]}
	{#key caseId}
		<Bureau
			desk={desks[caseId]}
			{theme}
			pins={meta.pins}
			{cards}
			notebookSeen={meta.notebookSeen}
			onback={() => {
				caseId = '';
				refresh();
			}}
			ontheme={setTheme}
			onpins={(pins) => {
				const stored = loadBureau();
				saveBureau({ ...stored, pins });
				meta = loadBureau();
			}}
			onseen={(notebookSeen) => {
				const stored = loadBureau();
				saveBureau({ ...stored, notebookSeen });
				meta = loadBureau();
			}}
			onprogress={refresh}
		/>
	{/key}
{:else}
	<CaseBoard
		{closed}
		{cards}
		seen={meta.notebookSeen}
		{theme}
		onopen={(id) => (caseId = id)}
		ontheme={toggleTheme}
		onseen={(notebookSeen) => {
			const stored = loadBureau();
			saveBureau({ ...stored, notebookSeen });
			meta = loadBureau();
		}}
	/>
{/if}
