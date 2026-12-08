import type { ClauseCard } from './clauses';
import type { CasePin, Level } from './types';

export const caseTitle = 'The Hoaxer of Willow Creek';

export const caseIntro =
	"Willow Creek used to be quiet. Now my inbox is full of Bigfoot reports. Either we've got a very busy Sasquatch, or somebody's pulling our fur. Find out which.";

export const blurbs: Record<string, string> = {
	sightings: 'One field report. report_year is already filled in.',
	witnesses: 'Who filed it. witness_id matches sightings.witness_id.'
};

export const clauses: ClauseCard[] = [
	{ name: 'SELECT', text: 'columns you want', levelId: 'c2-1' },
	{ name: 'FROM', text: 'table they come from', levelId: 'c2-1' },
	{ name: 'JOIN', text: 'glue a second table', levelId: 'c2-3' },
	{ name: 'ON', text: 'which columns match', levelId: 'c2-3' },
	{ name: 'WHERE', text: 'rows that pass a test', levelId: 'c2-1' },
	{ name: 'GROUP BY', text: 'split rows into piles', levelId: 'c2-1' },
	{ name: 'HAVING', text: 'keep piles that pass a test', levelId: 'c2-4' },
	{ name: 'ORDER BY', text: 'sort the result', levelId: 'c2-2' },
	{ name: 'LIMIT', text: 'keep the first rows', levelId: 'c2-2' }
];

function cellIs(cell: string | number | null, needle: string): boolean {
	return String(cell ?? '').toLowerCase() === needle.toLowerCase();
}

function rowHas(row: (string | number | null)[], needle: string): boolean {
	return row.some((cell) => cellIs(cell, needle));
}

export function backsSuspect(pins: CasePin[]): boolean {
	return pins.some((pin) => pin.values.some((row) => rowHas(row, 'Dale Huckabee')));
}

export function backsMotive(pins: CasePin[]): boolean {
	const occupation = pins.some((pin) =>
		pin.values.some((row) =>
			row.some((cell) => String(cell ?? '').includes('Big Foot Forward Tours'))
		)
	);
	const dated = pins.some((pin) =>
		pin.values.some(
			(row) =>
				(rowHas(row, 'Dale Huckabee') || rowHas(row, '17')) &&
				(rowHas(row, '2025-04-12') || rowHas(row, '2025-04-19'))
		)
	);
	return occupation && dated;
}

export function backsEvidence(pins: CasePin[]): boolean {
	return pins.some((pin) => {
		const daleFootprints = pin.values.filter(
			(row) => rowHas(row, 'Dale Huckabee') && rowHas(row, 'footprint')
		);
		if (daleFootprints.length === 51) return true;
		return pin.values.some(
			(row) => rowHas(row, 'footprint') && rowHas(row, '51') && rowHas(row, 'Dale Huckabee')
		);
	});
}

export const levels: Level[] = [
	{
		id: 'c2-1',
		kind: 'sql',
		title: '1. The Spike',
		brief: 'Count Willow Creek, one pile per year. I want the year this started.',
		task: 'Count Willow Creek sightings for each year. Return report_year, then the count. One row per year. Row order does not matter.',
		hints: {
			nudge:
				'You already know COUNT(*). Now you need one count per year instead of one count overall.',
			pattern: 'The clerk opens the Field Notebook to GROUP BY.',
			skeleton:
				"SELECT report_year, COUNT(*)\nFROM sightings\nWHERE county = 'Willow Creek'\nGROUP BY ____"
		},
		notes: {
			tools: 'GROUP BY, report_year',
			order: 'SELECT → FROM → WHERE → GROUP BY.',
			items: [
				{
					name: 'GROUP BY',
					text: 'GROUP BY splits the rows into piles, one pile per shared value, and COUNT(*) counts each pile. This file already has report_year, so you do not pull the year out of the date.',
					examples: [
						{
							sql: "SELECT report_year, COUNT(*) AS sightings FROM sightings WHERE county = 'Pine Hollow' GROUP BY report_year"
						}
					]
				}
			]
		},
		why: "The yearly counts confirm it: the jump starts in 2025. That's not a migration. That's a marketing campaign.",
		starter:
			"SELECT report_year, COUNT(*) AS sightings\nFROM sightings\nWHERE county = 'Willow Creek'",
		orderMatters: false,
		cardId: 'group-by',
		reference: `SELECT report_year, COUNT(*) AS sightings
FROM sightings
WHERE county = 'Willow Creek'
GROUP BY report_year
ORDER BY report_year`
	},
	{
		id: 'c2-2',
		kind: 'sql',
		title: '2. Frequent Reporters',
		brief: 'Somebody is filing Willow Creek over and over. I want the five busiest witness IDs.',
		task: 'Which 5 witness IDs filed the most Willow Creek reports? Return witness_id, then the count. The biggest count is the first row. Ties under that may sit in any order.',
		hints: {
			nudge: 'Group by the witness this time, then sort the biggest counts to the top.',
			pattern: 'The clerk opens the Field Notebook to GROUP BY.',
			skeleton:
				"SELECT witness_id, COUNT(*) AS reports\nFROM sightings\nWHERE county = 'Willow Creek'\nGROUP BY witness_id\nORDER BY ____ DESC\nLIMIT 5"
		},
		notes: {
			tools: 'GROUP BY, ORDER BY, LIMIT',
			order: 'SELECT → FROM → WHERE → GROUP BY → ORDER BY → LIMIT.',
			items: [
				{
					name: 'LIMIT',
					text: 'LIMIT keeps the first rows and throws out the rest. It is written last. Sort first, or the rows you keep are an accident. ORDER BY the count DESC, then LIMIT 5, is the top five.',
					examples: [
						{
							sql: 'SELECT county, COUNT(*) AS n FROM sightings GROUP BY county ORDER BY n DESC LIMIT 5'
						}
					]
				}
			]
		},
		why: 'One witness ID, #17, shows up far more often than anyone else. The sightings table only stores IDs, though. Who is #17? That name lives in the witness files.',
		starter:
			"SELECT witness_id, COUNT(*) AS reports\nFROM sightings\nWHERE county = 'Willow Creek'\nGROUP BY witness_id",
		orderMatters: false,
		grade: 'top',
		cardId: 'group-by',
		reference: `SELECT witness_id, COUNT(*) AS reports
FROM sightings
WHERE county = 'Willow Creek'
GROUP BY witness_id
ORDER BY reports DESC
LIMIT 5`
	},
	{
		id: 'c2-3',
		kind: 'sql',
		title: '3. Put a Name to It',
		brief: 'Witness #17 is just a number. The name is in the witness files.',
		task: "Witness #17 is just a number. Join the witness files and show #17's name, occupation, and each sighting date and evidence type, in that order. Row order does not matter.",
		hints: {
			nudge: "Both tables have a witness_id column. That's the thread that ties them together.",
			pattern: 'The clerk opens the Field Notebook to JOIN.',
			skeleton:
				'SELECT w.name, w.occupation, s.sighting_date, s.evidence_type\nFROM sightings s\nJOIN witnesses w ON s.witness_id = ____\nWHERE s.witness_id = 17'
		},
		notes: {
			tools: 'JOIN, table aliases',
			order: 'SELECT → FROM → JOIN → ON → WHERE.',
			items: [
				{
					name: 'JOIN',
					text: 'JOIN matches two tables on a shared column. sightings s means this query calls that table s. w.name only works after you define w. The match goes in ON.',
					examples: [
						{
							sql: 'SELECT w.name, w.town FROM witnesses w WHERE w.witness_id = 1'
						}
					]
				}
			]
		},
		why: '#17 is Dale Huckabee. His occupation reads "Owner, Big Foot Forward Tours."',
		starter: 'SELECT w.name, w.occupation\nFROM witnesses w\nWHERE w.witness_id = 17',
		orderMatters: false,
		cardId: 'join',
		reference: `SELECT w.name, w.occupation, s.sighting_date, s.evidence_type
FROM sightings s
JOIN witnesses w ON s.witness_id = w.witness_id
WHERE s.witness_id = 17`
	},
	{
		id: 'c2-4',
		kind: 'sql',
		title: '4. The Usual Suspects',
		brief: 'Lots of reports is not the same as a lie. Show me who cleared five.',
		task: 'List the name of every witness with 5 or more sightings, plus their count. Name first, then the count. Row order does not matter.',
		hints: {
			nudge: "WHERE filters rows before they're grouped. You need to filter the groups.",
			pattern: 'The clerk opens the Field Notebook to HAVING.',
			skeleton:
				'SELECT w.name, COUNT(*) AS reports\nFROM sightings s\nJOIN witnesses w ON s.witness_id = w.witness_id\nGROUP BY w.name\nHAVING ____'
		},
		notes: {
			tools: 'HAVING',
			order: 'SELECT → FROM → JOIN → ON → GROUP BY → HAVING.',
			items: [
				{
					name: 'HAVING',
					text: 'HAVING keeps piles after the count. WHERE cannot do that, because WHERE runs before the piles exist. The engine runs FROM and JOIN, then WHERE, then GROUP BY, then HAVING, then SELECT, then ORDER BY, then LIMIT.',
					examples: [
						{
							sql: 'SELECT county, COUNT(*) AS reports FROM sightings GROUP BY county HAVING COUNT(*) >= 30'
						}
					]
				}
			]
		},
		why: "Two people have filed many reports: Dale and Marge Ellison, a retired park ranger. Lots of reports doesn't make someone a liar. Rangers spend their whole lives in the woods.",
		starter:
			'SELECT w.name, COUNT(*) AS reports\nFROM sightings s\nJOIN witnesses w ON s.witness_id = w.witness_id\nGROUP BY w.name',
		orderMatters: false,
		cardId: 'having',
		reference: `SELECT w.name, COUNT(*) AS reports
FROM sightings s
JOIN witnesses w ON s.witness_id = w.witness_id
GROUP BY w.name
HAVING COUNT(*) >= 5`
	},
	{
		id: 'c2-5',
		kind: 'sql',
		title: '5. Rule Out the Ranger',
		brief: 'Dale and Marge both file a lot. I want the kind of evidence, not the reputation.',
		task: 'For Dale and Marge, count sightings by evidence type. Return the name, the evidence type, and the count. Row order does not matter.',
		hints: {
			nudge: 'You can group by more than one column. Each combination gets its own row.',
			pattern: 'The clerk opens the Field Notebook to GROUP BY.',
			skeleton:
				'SELECT w.name, s.evidence_type, COUNT(*) AS n\nFROM sightings s\nJOIN witnesses w ON s.witness_id = w.witness_id\nWHERE w.name IN (____)\nGROUP BY ____, ____'
		},
		notes: {
			tools: 'GROUP BY on two columns',
			order: 'SELECT → FROM → JOIN → ON → WHERE → GROUP BY.',
			items: [
				{
					name: 'Two piles at once',
					text: 'GROUP BY name, evidence_type makes one pile for each pair. Dale and footprints is one pile. Marge and audio is another.',
					examples: [
						{
							sql: "SELECT county, evidence_type, COUNT(*) AS n FROM sightings WHERE county = 'Cedar Falls' GROUP BY county, evidence_type"
						}
					]
				}
			]
		},
		why: "Marge's reports cover every evidence type, spread across 8 years. Dale's are all footprints, all since 2025.",
		starter:
			'SELECT w.name, s.evidence_type, COUNT(*) AS n\nFROM sightings s\nJOIN witnesses w ON s.witness_id = w.witness_id\nGROUP BY w.name, s.evidence_type',
		orderMatters: false,
		cardId: 'group-by',
		reference: `SELECT w.name, s.evidence_type, COUNT(*) AS n
FROM sightings s
JOIN witnesses w ON s.witness_id = w.witness_id
WHERE w.name IN ('Dale Huckabee', 'Marge Ellison')
GROUP BY w.name, s.evidence_type`
	},
	{
		id: 'c2-6',
		kind: 'accuse',
		title: '6. The Accusation',
		brief: 'An outlier is a lead. The case file is what you can accuse from.',
		task: 'Name the hoaxer. Pick the suspect, the motive, and the key evidence. Each one has to be backed by a result you pinned to the case file.',
		why: "Huckabee's tour bookings tripled after the first footprint went viral. Nice work, Analyst.",
		closedLine:
			"Huckabee's tour bookings tripled after the first footprint went viral. Nice work, Analyst.",
		lesson: 'An outlier is a lead, not a verdict.',
		slots: [
			{
				id: 'suspect',
				label: 'Suspect',
				choices: [
					{ id: 'dale', label: 'Dale Huckabee' },
					{ id: 'marge', label: 'Marge Ellison' },
					{ id: 'town', label: 'The town of Willow Creek' }
				],
				correct: 'dale',
				lines: {
					marge: "Marge? She's got audio, photos and hair samples going back to 2018. Try again.",
					town: 'A whole town did not open a tour company. Pick the person the file keeps pointing at.'
				},
				fallback: 'That does not close the file. Try again.',
				pinHint:
					'Pin a result that names Dale Huckabee. The case file is what you can accuse from.',
				backedBy: backsSuspect
			},
			{
				id: 'motive',
				label: 'Motive',
				choices: [
					{
						id: 'tours',
						label: 'His tour business opened one week before his first report'
					},
					{ id: 'ranger', label: 'She wanted the woods left alone' },
					{ id: 'funding', label: 'The county lost its park funding' }
				],
				correct: 'tours',
				lines: {
					ranger:
						"That is the ranger's story. The tour business is the one with a date next to it.",
					funding:
						'Nothing in the file says the county lost its funding. Stay with what you pinned.'
				},
				fallback: 'That does not close the file. Try again.',
				pinHint:
					'Pin a result that shows the tour business and the date of his first report. The case file is what you can accuse from.',
				backedBy: backsMotive
			},
			{
				id: 'evidence',
				label: 'Key evidence',
				choices: [
					{ id: 'prints', label: '51 reports, all footprints, all low credibility' },
					{ id: 'mixed', label: 'Nine reports of every kind, going back to 2018' },
					{ id: 'photo', label: 'One blurry photo from 2019' }
				],
				correct: 'prints',
				lines: {
					mixed: 'Those nine reports are why she stays on the list, not why she comes off it.',
					photo: "One old photo is not the pile. Count Dale's evidence."
				},
				fallback: 'That does not close the file. Try again.',
				pinHint:
					"Pin a result that shows Dale's footprints and the count. The case file is what you can accuse from.",
				backedBy: backsEvidence
			}
		]
	}
];
