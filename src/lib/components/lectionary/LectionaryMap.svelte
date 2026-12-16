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
		type Show,
		type Sources,
		type SundayYear,
		type WeekdayYear,
		type YearPick
	} from '$lib/lectionary/model';

	const SOURCES: [keyof Sources, string][] = [
		['sunday', 'Sundays'],
		['weekday', 'Weekdays'],
		['hours', 'Hours']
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
	const SUNDAY_YEARS: [SundayYear, string][] = [
		['A', 'A'],
		['B', 'B'],
		['C', 'C']
	];
	const WEEKDAY_YEARS: [WeekdayYear, string][] = [
		['I', 'I'],
		['II', 'II']
	];
	const LEGEND = [
		[0, 'Never'],
		[1, '1'],
		[2, '2–3'],
		[3, '4–7'],
		[4, '8+']
	] as const;

	let sources = $state<Sources>({ sunday: true, weekday: true, hours: false });
	let content = $state<ContentKey>('all');
	let show = $state<Show>('all');
	let query = $state('');
	let book = $state<Book | null>(null);
	let chapter = $state<Chapter | null>(null);
	let years = $state<YearPick>({ A: true, B: true, C: true, I: true, II: true });

	const kinds = $derived(CONTENT[content]);
	const summary = $derived(summarize(sources, content, years));
	const sundaysOn = $derived(sources.sunday);
	const weekdaysOn = $derived(sources.weekday);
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

	function toggleYear(id: keyof YearPick) {
		years[id] = !years[id];
	}

	function toggleSource(id: keyof Sources) {
		sources[id] = !sources[id];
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
				Each square is a chapter. Black means this view never appoints it. Greener means it is
				appointed more often.
			</p>
		</div>
		<div class="lx-controls">
			<div class="lx-control">
				<span class="lx-control-label">Include</span>
				<div class="lx-buttons">
					{#each SOURCES as [id, label] (id)}
						<button
							class="lx-button"
							class:active={sources[id]}
							type="button"
							aria-pressed={sources[id]}
							onclick={() => toggleSource(id)}
						>
							{label}
						</button>
					{/each}
				</div>
			</div>
			<div class="lx-control">
				<span class="lx-control-label">Sunday years</span>
				<div class="lx-buttons">
					{#each SUNDAY_YEARS as [id, label] (id)}
						<button
							class="lx-button"
							class:active={years[id]}
							type="button"
							aria-pressed={years[id]}
							disabled={!sundaysOn}
							title={sundaysOn
								? `Sunday Year ${label}`
								: 'Sunday years apply when Sundays are included'}
							onclick={() => toggleYear(id)}
						>
							{label}
						</button>
					{/each}
				</div>
			</div>
			<div class="lx-control">
				<span class="lx-control-label">Weekday years</span>
				<div class="lx-buttons">
					{#each WEEKDAY_YEARS as [id, label] (id)}
						<button
							class="lx-button"
							class:active={years[id]}
							type="button"
							aria-pressed={years[id]}
							disabled={!weekdaysOn}
							title={weekdaysOn
								? `Weekday Year ${label}`
								: 'Weekday years apply when weekdays are included'}
							onclick={() => toggleYear(id)}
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
		{sources}
		{kinds}
		{years}
		{show}
		{query}
		selectedBookId={book?.id ?? null}
		selectedChapterId={chapter?.id ?? null}
		onSelect={selectChapter}
	/>
	<footer class="lx-foot">
		<p>
			Squares use the chapter and verse numbers of the Mass lectionary. Sundays are the 3-year cycle
			and solemnities. Weekdays are the 2-year cycle and saints that have required readings. A, B,
			and C can be combined with I and II in any mix. A reading used every year of its cycle stays
			when any year of that cycle is on. Hours adds the four-week psalter, the one-year Office of
			Readings, and the short readings. Each breviary assignment counts once. Commons, votive
			Masses, and alleluia verses are left out.
		</p>
		<p>
			Reading list from the Lectionary for Mass (1981 Latin, 1998 USA), indexed by Felix Just, S.J.
			Verse totals follow the NABRE.
		</p>
	</footer>
	{#if book && chapter}
		<Detail {sources} {kinds} {years} {book} {chapter} onClose={closeDetail} />
	{/if}
</div>
