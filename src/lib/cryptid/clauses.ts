export type ClauseCard = {
	name: string;
	text: string;
	levelId: string;
};

export type FilingSlot = ClauseCard & { learned: boolean };

/** SQL clause order. A clause appears once the level that teaches it is unlocked. */
export const clauses: ClauseCard[] = [
	{ name: 'SELECT', text: 'columns you want', levelId: 'l1' },
	{ name: 'FROM', text: 'table they come from', levelId: 'l1' },
	{ name: 'JOIN', text: 'glue a second table', levelId: 'l4' },
	{ name: 'ON', text: 'which columns match', levelId: 'l4' },
	{ name: 'WHERE', text: 'rows that pass a test', levelId: 'l2' },
	{ name: 'GROUP BY', text: 'split rows into piles', levelId: 'l3' },
	{ name: 'ORDER BY', text: 'sort the result', levelId: 'l2' }
];
