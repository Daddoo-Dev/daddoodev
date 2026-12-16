<script lang="ts">
	import {
		books,
		chapterUses,
		level,
		type Book,
		type Chapter,
		type Kind,
		type Show,
		type Sources,
		type YearPick
	} from '$lib/lectionary/model';

	type VisibleChapter = { chapter: Chapter; count: number; shade: number };
	type VisibleBook = { book: Book; chapters: VisibleChapter[] };
	type VisibleGroup = { name: string; books: VisibleBook[] };

	let {
		sources,
		kinds,
		years,
		show,
		query,
		selectedBookId,
		selectedChapterId,
		onSelect
	}: {
		sources: Sources;
		kinds: Set<Kind>;
		years: YearPick;
		show: Show;
		query: string;
		selectedBookId: string | null;
		selectedChapterId: string | null;
		onSelect: (book: Book, chapter: Chapter) => void;
	} = $props();

	const groups = $derived.by(() => {
		const q = query.trim().toLowerCase();
		const built: VisibleGroup[] = [];
		let current: VisibleGroup | null = null;
		for (const book of books()) {
			if (q && !book.name.toLowerCase().includes(q)) continue;
			const chapters: VisibleChapter[] = [];
			for (const chapter of book.chapters) {
				const count = chapterUses(sources, book.id, chapter.id, kinds, years).length;
				const shade = level(count);
				if (show === 'unused' && shade !== 0) continue;
				if (show === 'used' && shade === 0) continue;
				chapters.push({ chapter, count, shade });
			}
			if (!chapters.length) continue;
			if (!current || current.name !== book.group) {
				current = { name: book.group, books: [] };
				built.push(current);
			}
			current.books.push({ book, chapters });
		}
		return built;
	});

	function timesLabel(count: number): string {
		return count === 1 ? '1 appointment' : `${count} appointments`;
	}
</script>

<div class="lx-map">
	{#if groups.length === 0}
		<p class="lx-empty">No chapters match.</p>
	{:else}
		{#each groups as group (group.name)}
			<section class="lx-group">
				<h2>{group.name}</h2>
				{#each group.books as entry (entry.book.id)}
					<div class="lx-book" id="book-{entry.book.id}">
						<h3>{entry.book.name}</h3>
						<div class="lx-cells">
							{#each entry.chapters as cell (entry.book.id + '-' + cell.chapter.id)}
								<button
									class="lx-cell g{cell.shade}"
									class:selected={selectedBookId === entry.book.id &&
										selectedChapterId === cell.chapter.id}
									type="button"
									aria-pressed={selectedBookId === entry.book.id &&
										selectedChapterId === cell.chapter.id}
									title="{entry.book.name} {cell.chapter.id}, {timesLabel(cell.count)}"
									onclick={() => onSelect(entry.book, cell.chapter)}
								>
									{cell.chapter.id}
								</button>
							{/each}
						</div>
					</div>
				{/each}
			</section>
		{/each}
	{/if}
</div>
