export type NotebookCard = {
	id: string;
	title: string;
	does: string;
	picture: string;
	example: string;
	mistake: string;
	order: string;
	unlocksWhen: { caseId: string; levelId: string }[];
};

/** Concept cards. A later case unlocks a card by listing its level here. */
export const notebookCards: NotebookCard[] = [
	{
		id: 'group-by',
		title: 'GROUP BY',
		does: 'It sorts rows into piles that share a value, then lets you count each pile.',
		picture: 'Sort the field reports into piles by year. Each pile gets one count.',
		example: 'SELECT county, COUNT(*) FROM sightings GROUP BY county;',
		mistake: 'Selecting a column that is not grouped and not counted, like location_desc.',
		order: '',
		unlocksWhen: [
			{ caseId: 'case-01', levelId: 'l3' },
			{ caseId: 'case-02', levelId: 'c2-1' }
		]
	},
	{
		id: 'join',
		title: 'JOIN',
		does: 'It matches two tables on a shared column and returns them as one result.',
		picture: 'The report says witness #17. The name is in the other folder. JOIN is the lookup.',
		example: 'FROM sightings s JOIN witnesses w ON s.witness_id = w.witness_id',
		mistake: 'Forgetting ON. That matches every row with every other row.',
		order: '',
		unlocksWhen: [
			{ caseId: 'case-01', levelId: 'l4' },
			{ caseId: 'case-02', levelId: 'c2-3' }
		]
	},
	{
		id: 'aliases',
		title: 'Table aliases',
		does: 'A short nickname for a table, written right after the table name.',
		picture: 'Calling the binder "W-file" instead of "Witness Records Binder" every time.',
		example: 'sightings s means you can call this table s.',
		mistake: 'Using w.name without defining w.',
		order: '',
		unlocksWhen: [
			{ caseId: 'case-01', levelId: 'l4' },
			{ caseId: 'case-02', levelId: 'c2-3' }
		]
	},
	{
		id: 'having',
		title: 'HAVING',
		does: 'It keeps piles after the count, and throws out the piles that fail the test.',
		picture: 'Keep only the piles with 5 or more reports. The small piles stay in the drawer.',
		example: 'GROUP BY witness_id HAVING COUNT(*) >= 5',
		mistake: 'WHERE COUNT(*) does not work. WHERE runs before the piles exist.',
		order:
			'The engine runs FROM / JOIN, then WHERE, then GROUP BY, then HAVING, then SELECT, then ORDER BY, then LIMIT.',
		unlocksWhen: [{ caseId: 'case-02', levelId: 'c2-4' }]
	}
];
