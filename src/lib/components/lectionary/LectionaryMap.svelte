<script lang="ts">
	import { onMount } from 'svelte';
	import Detail from './Detail.svelte';
	import Heatmap from './Heatmap.svelte';
	import {
		CONTENT,
		formatCount,
		formatPercent,
		headline,
		summarize,
		type Book,
		type Chapter,
		type ContentKey,
		type Cycle,
		type Show
	} from '$lib/lectionary/model';

	const CYCLES: [Cycle, string][] = [
		['sunday', 'Sundays'],
		['weekday', 'Weekdays'],
		['both', 'Both']
	];
	const CONTENTS: [ContentKey, string][] = [
		['all', 'Everything'],
		['readings', 'Readings'],
		['gospels', 'Gospels'],
		['psalms', 'Psalms']
	];
	const SHOWS: [Show, string][] = [
		['all', 'All chapters'],
		['unused', 'Never appointed'],
		['used', 'Appointed']
	];
	const LEGEND = [
		[0, 'Never'],
		[1, '1'],
		[2, '2–3'],
		[3, '4–7'],
		[4, '8+']
	] as const;

	let cycle = $state<Cycle>('both');
	let content = $state<ContentKey>('all');
	let show = $state<Show>('all');
	let query = $state('');
	let book = $state<Book | null>(null);
	let chapter = $state<Chapter | null>(null);

	const kinds = $derived(CONTENT[content]);
	const summary = $derived(summarize(cycle, content));
	const head = $derived(headline(summary, content));
	const sections = $derived(Object.values(summary.sections));

	function selectChapter(nextBook: Book, nextChapter: Chapter) {
		if (book?.id === nextBook.id && chapter?.id === nextChapter.id) {
			closeDetail();
			return;
		}
		book = nextBook;
		chapter = nextChapter;
	}

	function closeDetail() {
		book = null;
		chapter = null;
	}

	$effect(() => {
		const q = query.trim().toLowerCase();
		if (book && q && !book.name.toLowerCase().includes(q)) closeDetail();
	});

	onMount(() => {
		const onKey = (event: KeyboardEvent) => {
			if (event.key === 'Escape') closeDetail();
		};
		window.addEventListener('keydown', onKey);
		return () => window.removeEventListener('keydown', onKey);
	});
</script>

<div class="lectionary" class:detail-open={book !== null && chapter !== null}>
	<header class="lx-top">
		<div>
			<h1>Lectionary Map</h1>
			<p class="lx-lede">
				Each square is a chapter. Black means the cycle never appoints it. Greener means it is
				appointed more often.
			</p>
		</div>
		<div class="lx-controls">
			<div class="lx-control">
				<span class="lx-control-label">Cycle</span>
				<div class="lx-buttons">
					{#each CYCLES as [id, label] (id)}
						<button
							class="lx-button"
							class:active={cycle === id}
							type="button"
							onclick={() => (cycle = id)}
						>
							{label}
						</button>
					{/each}
				</div>
			</div>
			<div class="lx-control">
				<span class="lx-control-label">Count</span>
				<div class="lx-buttons">
					{#each CONTENTS as [id, label] (id)}
						<button
							class="lx-button"
							class:active={content === id}
							type="button"
							onclick={() => (content = id)}
						>
							{label}
						</button>
					{/each}
				</div>
			</div>
			<div class="lx-control">
				<span class="lx-control-label">Show</span>
				<div class="lx-buttons">
					{#each SHOWS as [id, label] (id)}
						<button
							class="lx-button"
							class:active={show === id}
							type="button"
							onclick={() => (show = id)}
						>
							{label}
						</button>
					{/each}
				</div>
			</div>
			<label class="lx-control lx-book-control">
				<span class="lx-control-label">Book</span>
				<input type="search" autocomplete="off" bind:value={query} />
			</label>
		</div>
		<div class="lx-headline">
			<p class="lx-percent">{formatPercent(head.hit, head.total)}</p>
			<p class="lx-headline-label">
				{formatCount(head.hit)} of {formatCount(head.total)} verses {head.label}
			</p>
		</div>
		<div class="lx-stat-row">
			{#each sections as section (section.label)}
				<p><strong>{formatPercent(section.hit, section.total)}</strong> {section.label}</p>
			{/each}
		</div>
		<p class="lx-chapter-line">
			{formatCount(summary.chaptersHit)} of {formatCount(summary.chaptersTotal)} chapters are appointed
			in this view
		</p>
		<div class="lx-legend">
			{#each LEGEND as [shade, label] (shade)}
				<span class="lx-legend-item">
					<span class="lx-cell g{shade}">{shade === 0 ? '' : ' '}</span>
					<span>{label}</span>
				</span>
			{/each}
			<span class="lx-legend-caption">Shade is how many times this view appoints the chapter.</span>
		</div>
	</header>
	<Heatmap
		{cycle}
		{kinds}
		{show}
		{query}
		selectedBookId={book?.id ?? null}
		selectedChapterId={chapter?.id ?? null}
		onSelect={selectChapter}
	/>
	<footer class="lx-foot">
		<p>
			Squares use the chapter and verse numbers of the Mass lectionary. Sundays are the 3-year cycle
			and solemnities. Weekdays are the 2-year cycle and saints that have required readings. A
			passage listed in both counts once under Both. Short and long forms both count. Commons,
			votive Masses, and alleluia verses are left out.
		</p>
		<p>
			Reading list from the Lectionary for Mass (1981 Latin, 1998 USA), indexed by Felix Just, S.J.
			Verse totals follow the NABRE.
		</p>
	</footer>
	{#if book && chapter}
		<Detail {cycle} {kinds} {book} {chapter} onClose={closeDetail} />
	{/if}
</div>
