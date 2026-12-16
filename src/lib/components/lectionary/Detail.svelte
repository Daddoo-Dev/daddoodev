<script lang="ts">
	import {
		chapterUses,
		level,
		verseHits,
		yearLabel,
		type Book,
		type Chapter,
		type Kind,
		type Sources,
		type YearPick
	} from '$lib/lectionary/model';

	const KIND_LABEL: Record<Kind, string> = {
		reading: 'Reading',
		gospel: 'Gospel',
		psalm: 'Psalm'
	};

	let {
		sources,
		kinds,
		years,
		book,
		chapter,
		onClose
	}: {
		sources: Sources;
		kinds: Set<Kind>;
		years: YearPick;
		book: Book;
		chapter: Chapter;
		onClose: () => void;
	} = $props();

	const items = $derived(
		chapterUses(sources, book.id, chapter.id, kinds, years)
			.slice()
			.sort((a, b) => a.where.localeCompare(b.where) || a.ref.localeCompare(b.ref))
	);
	const hits = $derived(verseHits(items));
	const versesUsed = $derived.by(() => {
		let used = 0;
		for (let verse = 1; verse <= chapter.verses; verse += 1) {
			if ((hits.get(verse) ?? 0) > 0) used += 1;
		}
		return used;
	});
	const title = $derived(
		book.id === 'psalms' ? `Psalm ${chapter.id}` : `${book.name} ${chapter.id}`
	);
	const appointmentLabel = $derived(items.length === 1 ? 'appointment' : 'appointments');

	function verseTitle(verse: number, count: number): string {
		const times = count === 1 ? '1 time' : `${count} times`;
		return `Verse ${verse}, appointed ${times}`;
	}

	function meta(where: string, year: string, lec: string): string {
		return [where, yearLabel(year), lec ? `Lec. ${lec}` : ''].filter(Boolean).join(' · ');
	}
</script>

<aside class="lx-detail">
	<div class="lx-detail-head">
		<h2>{title}</h2>
		<button class="lx-button" type="button" onclick={onClose}>Close</button>
	</div>
	<p class="lx-detail-summary">
		{items.length}
		{appointmentLabel} · {versesUsed} of {chapter.verses} verses
	</p>
	<div class="lx-verses">
		{#each Array.from({ length: chapter.verses }, (_, index) => index + 1) as verse (verse)}
			{@const count = hits.get(verse) ?? 0}
			<span class="lx-verse g{level(count)}" title={verseTitle(verse, count)}>{verse}</span>
		{/each}
	</div>
	{#if chapter.verses > chapter.base}
		<p class="lx-note">
			This chapter includes lectionary verse numbers past the NABRE count of {chapter.base}.
		</p>
	{/if}
	{#if items.length === 0}
		<p class="lx-note">Nothing in this view appoints this chapter.</p>
	{:else}
		<ul class="lx-appointments">
			{#each items as item (`${item.lec}|${item.ref}|${item.where}`)}
				<li>
					<span class="lx-kind">{KIND_LABEL[item.kind]}</span>
					<span class="lx-ref">{item.ref}</span>
					<span class="lx-meta">{meta(item.where, item.year, item.lec)}</span>
				</li>
			{/each}
		</ul>
	{/if}
</aside>
