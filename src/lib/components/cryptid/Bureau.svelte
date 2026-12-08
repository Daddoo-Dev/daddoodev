<script lang="ts">
	import { onMount, tick } from 'svelte';
	import { caseIntro, caseTitle, levelById, levels } from '$lib/cryptid/case-01';
	import { readChartRows, readSchema } from '$lib/cryptid/caseData';
	import { clauses } from '$lib/cryptid/clauses';
	import { getDatabase, openCase } from '$lib/cryptid/engine';
	import { compareResults } from '$lib/cryptid/gradeSql';
	import { nextOpener } from '$lib/cryptid/openers';
	import { clearProgress, isUnlocked, loadProgress, noHintsStamp, saveProgress } from '$lib/cryptid/progress';
	import { executeSelect, type QueryOutcome } from '$lib/cryptid/query';
	import type {
		ChartChoice,
		ChartRow,
		Progress,
		ResultTable,
		SchemaTable,
		YetiMood
	} from '$lib/cryptid/types';
	import ChartLevel from './ChartLevel.svelte';
	import SchemaViewer from './SchemaViewer.svelte';
	import SqlLevel from './SqlLevel.svelte';
	import Yeti from './Yeti.svelte';

	const blankChart = (): ChartChoice => ({ mark: 'line', x: '', y: '', series: '' });

	let progress = $state<Progress>({
		solved: [],
		current: levels[0].id,
		theme: 'system',
		notesSeen: [],
		cheatOpen: true,
		clerkAsked: [],
		evidenceUsed: false,
		hintsTracked: false
	});
	let ready = $state(false);
	let loadError = $state('');
	let running = $state(false);
	let hintTier = $state(0);
	let notesOpen = $state(true);
	let feedback = $state('');
	let tone = $state<'idle' | 'ok' | 'bad'>('idle');
	let opener = $state('');
	let query = $state(levels[0].kind === 'sql' ? levels[0].starter : '');
	let result = $state<ResultTable | null>(null);
	let schema = $state<SchemaTable[]>([]);
	let chartRows = $state<ChartRow[]>([]);
	let chartChoice = $state<ChartChoice>(blankChart());
	let drafts = $state<Record<string, string>>({});
	let chartDrafts = $state<Record<string, ChartChoice>>({});

	let current = $derived(levelById(progress.current));
	let mood: YetiMood = $derived(
		tone === 'ok' ? 'pleased' : tone === 'bad' ? 'confused' : 'unimpressed'
	);
	let nextLevel = $derived.by(() => {
		const index = levels.findIndex((level) => level.id === current.id);
		return levels[index + 1];
	});
	let filing = $derived(
		clauses.map((clause) => ({
			...clause,
			learned: isUnlocked(clause.levelId, progress.solved)
		}))
	);
	let caseSolved = $derived(levels.every((level) => progress.solved.includes(level.id)));
	let noHints = $derived(noHintsStamp(progress));

	function markNotesSeen(id: string) {
		if (progress.notesSeen.includes(id)) return;
		progress.notesSeen = [...progress.notesSeen, id];
	}

	function rememberQuery(value: string) {
		query = value;
		drafts[current.id] = value;
	}

	function rememberChart(choice: ChartChoice) {
		chartChoice = choice;
		chartDrafts[current.id] = choice;
	}

	function showLevel(id: string) {
		const level = levelById(id);
		if (level.kind === 'sql') query = drafts[id] ?? level.starter;
		if (level.kind === 'chart') {
			chartChoice = chartDrafts[id] ?? blankChart();
			if (ready) chartRows = readChartRows(level);
		}
	}

	function selectLevel(id: string) {
		if (!isUnlocked(id, progress.solved)) return;
		if (id !== progress.current) markNotesSeen(progress.current);
		progress.current = id;
		hintTier = 0;
		notesOpen = !progress.notesSeen.includes(id);
		feedback = '';
		tone = 'idle';
		result = null;
		showLevel(id);
		saveProgress(progress);
	}

	function setNotesOpen(open: boolean) {
		notesOpen = open;
		if (!open) {
			markNotesSeen(current.id);
			saveProgress(progress);
		}
	}

	function toggleCheat() {
		progress.cheatOpen = !progress.cheatOpen;
		saveProgress(progress);
	}

	function nextHint() {
		if (hintTier === 0 && !progress.solved.includes(current.id) && !progress.clerkAsked.includes(current.id)) {
			progress.clerkAsked = [...progress.clerkAsked, current.id];
			saveProgress(progress);
		}
		hintTier = Math.min(3, hintTier + 1);
	}

	function runFree(sql: string): QueryOutcome {
		if (!ready) return { table: null, error: 'The case file is still opening.' };
		return executeSelect(getDatabase(), sql);
	}

	function runEvidence(sql: string): QueryOutcome {
		if (!progress.evidenceUsed) {
			progress.evidenceUsed = true;
			saveProgress(progress);
		}
		return runFree(sql);
	}

	function say(message: string, bad: boolean) {
		feedback = message;
		tone = bad ? 'bad' : 'ok';
		if (bad) opener = nextOpener();
	}

	async function revealFeedback() {
		await tick();
		document.querySelector('.cdb-work > .cdb-feedback')?.scrollIntoView({ block: 'nearest' });
	}

	function markSolved(id: string) {
		if (progress.solved.includes(id)) return;
		progress.solved = [...progress.solved, id];
		saveProgress(progress);
	}

	function toggleTheme() {
		const resolved =
			progress.theme === 'system'
				? window.matchMedia('(prefers-color-scheme: light)').matches
					? 'light'
					: 'dark'
				: progress.theme;
		progress.theme = resolved === 'dark' ? 'light' : 'dark';
		saveProgress(progress);
	}

	function reset() {
		const theme = progress.theme;
		progress = clearProgress(theme);
		drafts = {};
		chartDrafts = {};
		hintTier = 0;
		notesOpen = true;
		feedback = '';
		tone = 'idle';
		result = null;
		chartChoice = blankChart();
		showLevel(progress.current);
	}

	async function runSql() {
		if (!ready || running || current.kind !== 'sql') return;
		running = true;
		const player = executeSelect(getDatabase(), query);
		if (player.error || !player.table) {
			result = null;
			say(player.error ?? 'That did not run.', true);
			running = false;
			await revealFeedback();
			return;
		}
		result = player.table;
		const reference = executeSelect(getDatabase(), current.reference);
		if (reference.error || !reference.table) {
			say('The answer key failed. That is a bug in the case, not in your query.', true);
			running = false;
			await revealFeedback();
			return;
		}
		const grade = compareResults(player.table, reference.table, current.orderMatters, query);
		if (grade.ok) {
			say('That matches.', false);
			markSolved(current.id);
		} else {
			say(grade.message, true);
		}
		running = false;
		await revealFeedback();
	}

	function selectNext() {
		if (!nextLevel) return;
		selectLevel(nextLevel.id);
	}

	async function onChartResult(outcome: { ok: boolean; message: string }) {
		say(outcome.message, !outcome.ok);
		if (outcome.ok) markSolved(current.id);
		await revealFeedback();
	}

	onMount(() => {
		progress = loadProgress();
		notesOpen = !progress.notesSeen.includes(progress.current);
		showLevel(progress.current);
		let cancel = false;
		openCase()
			.then(() => {
				if (cancel) return;
				schema = readSchema();
				const level = levelById(progress.current);
				if (level.kind === 'chart') chartRows = readChartRows(level);
				ready = true;
			})
			.catch(() => {
				if (cancel) return;
				loadError =
					'The case file did not open. This page needs WebAssembly and has to be served by a web server, not opened as a file.';
			});
		return () => {
			cancel = true;
		};
	});
</script>

<div class="cdb" data-theme={progress.theme === 'system' ? undefined : progress.theme}>
	{#if !ready}
		<div class="cdb-boot">
			<p class="cdb-kicker">Cryptid Data Bureau</p>
			<h1>{caseTitle}</h1>
			{#if loadError}
				<p class="cdb-feedback is-bad" role="status">{loadError}</p>
			{:else}
				<p class="cdb-boot__line">Pulling the file…</p>
			{/if}
		</div>
	{:else}
	<header class="cdb-top">
		<div>
			<p class="cdb-kicker">Cryptid Data Bureau</p>
			<h1>{caseTitle}</h1>
			<p class="cdb-intro">{caseIntro}</p>
		</div>
		<div class="cdb-top__actions">
			<a class="cdb-button cdb-button--quiet" href="/#lab">Back to the lab</a>
			<button class="cdb-button cdb-button--quiet" type="button" onclick={toggleTheme}>
				Toggle theme
			</button>
			<button class="cdb-button cdb-button--quiet" type="button" onclick={reset}>Start over</button>
		</div>
	</header>

	<div class="cdb-layout">
			<div class="cdb-side">
				<div class="cdb-brief">
					<Yeti {mood} />
					<div>
						<h2>From the Yeti</h2>
						<p>{current.brief}</p>
					</div>
				</div>
				<ul class="cdb-stamps" aria-label="Case file stamps">
					<li class={{ 'is-stamped': caseSolved }}>Case solved</li>
					{#if noHints !== 'hidden'}
						<li class={{ 'is-stamped': noHints === 'earned' }}>Solved with no hints</li>
					{/if}
					<li class={{ 'is-stamped': progress.evidenceUsed }}>Used the Evidence Room</li>
				</ul>
				<nav aria-label="Levels">
					<ol class="cdb-levels">
						{#each levels as level (level.id)}
							{@const unlocked = isUnlocked(level.id, progress.solved)}
							{@const solved = progress.solved.includes(level.id)}
							<li>
								<button
									class={[
										'cdb-level',
										{ 'is-current': level.id === current.id, 'is-solved': solved }
									]}
									type="button"
									disabled={!unlocked}
									aria-current={level.id === current.id ? 'step' : undefined}
									onclick={() => selectLevel(level.id)}
								>
									{level.title}
									{#if solved}
										<span class="cdb-level__state">Solved</span>
									{:else if !unlocked}
										<span class="cdb-level__state">Locked</span>
									{/if}
								</button>
							</li>
						{/each}
					</ol>
				</nav>
			</div>

			<div class="cdb-main">
				<h2 class="cdb-task-title">{current.title}</h2>
				<p class="cdb-task">{current.task}</p>
				{#if current.kind === 'sql'}
					<SqlLevel
						levelId={current.id}
						value={query}
						notes={current.notes}
						{notesOpen}
						hints={current.hints}
						{hintTier}
						why={current.why}
						solved={progress.solved.includes(current.id)}
						{ready}
						{running}
						{result}
						{feedback}
						{tone}
						{opener}
						onvalue={rememberQuery}
						onrun={runSql}
						onhint={nextHint}
						onnotes={setNotesOpen}
						ontry={runFree}
						onevidence={runEvidence}
					/>
				{:else}
					<ChartLevel
						level={current}
						rows={chartRows}
						choice={chartChoice}
						{notesOpen}
						{hintTier}
						whyVisible={progress.solved.includes(current.id)}
						{ready}
						{feedback}
						{tone}
						{opener}
						onchoice={rememberChart}
						onhint={nextHint}
						onnotes={setNotesOpen}
						ontry={runFree}
						onevidence={runEvidence}
						onresult={onChartResult}
					/>
				{/if}
				{#if progress.solved.includes(current.id) && nextLevel}
					<button class="cdb-button" type="button" onclick={selectNext}>Next level</button>
				{/if}
				{#if current.id === 'l6' && progress.solved.includes('l6')}
					<p class="cdb-why">
						Case closed. The footprints did not vanish. The file stops in March, and Peg has been
						filing the woods under one name.
					</p>
				{/if}
			</div>

			<SchemaViewer
				tables={schema}
				clauses={filing}
				cheatOpen={progress.cheatOpen}
				oncheat={toggleCheat}
			/>
	</div>
	{/if}
</div>
