import raw from '$lib/data/lectionary.json';

export type Kind = 'reading' | 'gospel' | 'psalm';
export type MassCycle = 'sunday' | 'weekday';
export type ContentKey = 'all' | 'readings' | 'gospels' | 'psalms';
export type Show = 'all' | 'unused' | 'used';
export type SundayYear = 'A' | 'B' | 'C';
export type WeekdayYear = 'I' | 'II';

export type YearPick = {
	A: boolean;
	B: boolean;
	C: boolean;
	I: boolean;
	II: boolean;
};

export type Sources = {
	sunday: boolean;
	weekday: boolean;
	hours: boolean;
};

export type VerseRange = [number, number];

export type Use = {
	ref: string;
	lec: string;
	where: string;
	year: string;
	kind: Kind;
	verses: VerseRange[];
};

export type Chapter = {
	id: string;
	verses: number;
	base: number;
};

export type Book = {
	id: string;
	name: string;
	testament: string;
	group: string;
	chapters: Chapter[];
};

type LectionaryData = {
	books: Book[];
	uses: {
		sunday: Record<string, Record<string, Use[]>>;
		weekday: Record<string, Record<string, Use[]>>;
		hours: Record<string, Record<string, Use[]>>;
	};
};

const data = raw as unknown as LectionaryData;

const GOSPELS = new Set(['matthew', 'mark', 'luke', 'john']);

export const CONTENT: Record<ContentKey, Set<Kind>> = {
	all: new Set(['reading', 'gospel', 'psalm']),
	readings: new Set(['reading', 'gospel']),
	gospels: new Set(['gospel']),
	psalms: new Set(['psalm'])
};

export function books(): Book[] {
	return data.books;
}

export function level(count: number): number {
	if (count <= 0) return 0;
	if (count === 1) return 1;
	if (count <= 3) return 2;
	if (count <= 7) return 3;
	return 4;
}

const SUNDAY_YEARS: SundayYear[] = ['A', 'B', 'C'];

export function yearApplies(cycle: MassCycle, item: Use, years: YearPick): boolean {
	if (cycle === 'sunday') {
		const selected = SUNDAY_YEARS.filter((year) => years[year]);
		if (selected.length === 0) return false;
		const match = item.lec.match(/-([ABC]+)$/);
		if (!match) return true;
		return selected.some((year) => match[1].includes(year));
	}
	if (!years.I && !years.II) return false;
	if (item.year === '1') return years.I;
	if (item.year === '2') return years.II;
	return item.year === '1+2';
}

export function chapterUses(
	sources: Sources,
	bookId: string,
	chapterId: string,
	kinds: Set<Kind>,
	years: YearPick
): Use[] {
	const names = (['sunday', 'weekday', 'hours'] as const).filter((name) => sources[name]);
	const seen = new Set<string>();
	const items: Use[] = [];
	for (const name of names) {
		const list = data.uses[name]?.[bookId]?.[chapterId] ?? [];
		for (const item of list) {
			if (!kinds.has(item.kind)) continue;
			if (name !== 'hours' && !yearApplies(name, item, years)) continue;
			const key = `${name}|${item.lec}|${item.ref}|${item.kind}|${item.year}|${item.where}`;
			if (seen.has(key)) continue;
			seen.add(key);
			items.push(item);
		}
	}
	return items;
}

export function verseHits(items: Use[]): Map<number, number> {
	const hits = new Map<number, number>();
	for (const item of items) {
		for (const [start, end] of item.verses) {
			for (let verse = start; verse <= end; verse += 1) {
				hits.set(verse, (hits.get(verse) ?? 0) + 1);
			}
		}
	}
	return hits;
}

type Section = { label: string; hit: number; total: number };

export type Summary = {
	chaptersHit: number;
	chaptersTotal: number;
	sections: {
		ot: Section;
		psalms: Section;
		gospels: Section;
		letters: Section;
	};
};

function sectionId(book: Book): keyof Summary['sections'] {
	if (book.id === 'psalms') return 'psalms';
	if (GOSPELS.has(book.id)) return 'gospels';
	if (book.testament === 'nt') return 'letters';
	return 'ot';
}

export function summarize(sources: Sources, content: ContentKey, years: YearPick): Summary {
	const kinds = CONTENT[content];
	const summary: Summary = {
		chaptersHit: 0,
		chaptersTotal: 0,
		sections: {
			ot: { label: 'Old Testament', hit: 0, total: 0 },
			psalms: { label: 'Psalms', hit: 0, total: 0 },
			gospels: { label: 'Gospels', hit: 0, total: 0 },
			letters: { label: 'Other New Testament', hit: 0, total: 0 }
		}
	};
	for (const book of data.books) {
		const section = summary.sections[sectionId(book)];
		for (const chapter of book.chapters) {
			summary.chaptersTotal += 1;
			const items = chapterUses(sources, book.id, chapter.id, kinds, years);
			const hits = verseHits(items);
			let used = 0;
			for (let verse = 1; verse <= chapter.verses; verse += 1) {
				if ((hits.get(verse) ?? 0) > 0) used += 1;
			}
			section.hit += used;
			section.total += chapter.verses;
			if (items.length > 0) summary.chaptersHit += 1;
		}
	}
	return summary;
}

export function headline(
	summary: Summary,
	content: ContentKey
): { hit: number; total: number; label: string } {
	if (content === 'gospels') return scope(summary.sections.gospels, 'of the Gospels');
	if (content === 'psalms') return scope(summary.sections.psalms, 'of the Psalms');
	if (content === 'readings') {
		const hit =
			summary.sections.ot.hit + summary.sections.gospels.hit + summary.sections.letters.hit;
		const total =
			summary.sections.ot.total + summary.sections.gospels.total + summary.sections.letters.total;
		return scope({ hit, total }, 'of the Bible outside the Psalms');
	}
	const hit =
		summary.sections.ot.hit +
		summary.sections.psalms.hit +
		summary.sections.gospels.hit +
		summary.sections.letters.hit;
	const total =
		summary.sections.ot.total +
		summary.sections.psalms.total +
		summary.sections.gospels.total +
		summary.sections.letters.total;
	return scope({ hit, total }, 'of the Bible');
}

function scope(section: { hit: number; total: number }, label: string) {
	return { hit: section.hit, total: section.total, label };
}

export function formatPercent(hit: number, total: number): string {
	if (!total) return '0%';
	return `${((100 * hit) / total).toFixed(1)}%`;
}

export function formatCount(value: number): string {
	return value.toLocaleString('en-US');
}

export function yearLabel(year: string): string {
	if (year === '1') return 'Year I';
	if (year === '2') return 'Year II';
	if (year === '1+2') return 'Years I and II';
	return '';
}
