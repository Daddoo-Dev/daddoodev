import type { Level } from './types';

/**
 * Case 1. The `reference` query is the hidden answer key.
 * Grading runs it and compares result values, so any query with the same
 * result passes. Players never see `reference`.
 *
 * To add a level, append an object here and re-run npm run cryptid:check.
 */
export const caseTitle = 'The Case of the Vanishing Footprints';

export const caseIntro =
	'The Yeti thinks sightings fell off a cliff this year. The file is on your desk. He is not opening it.';

export const levels: Level[] = [
	{
		id: 'l1',
		kind: 'sql',
		title: '1. Useful columns',
		brief:
			'Rookie. That spreadsheet has too many columns and I am not opening it again. Pull the date, the cryptid, the location, and the witness. That is the whole request.',
		task: 'From sightings, return four columns in this order: reported_on, cryptid, location_id, witness_id. Every row. Aliases are fine. Order does not matter.',
		hints: {
			nudge: 'You do not need every column. Name the four this task asked for, and say which table they come from.',
			pattern:
				'Name those four columns. SELECT * brings the whole folder, and this desk does not want the whole folder.',
			skeleton: 'SELECT ___, ___, ___, ___\nFROM sightings'
		},
		notes: {
			tools: 'SELECT, FROM',
			order: 'SQL clauses must be written in a fixed order: SELECT → FROM.',
			items: [
				{
					name: 'SELECT and FROM',
					text: 'SELECT picks the columns you want back. FROM says which table they come from. Write SELECT first, then FROM. A star, *, means every column, which is more folder than this desk usually wants. Scratch, under the editor, runs any SELECT and does not grade it. Look at the data before you answer the Yeti.',
					examples: [{ sql: 'SELECT name, reliability FROM witnesses' }]
				}
			]
		},
		why: 'You only asked for the four the Yeti can stand to look at.',
		starter: 'SELECT *\nFROM sightings',
		orderMatters: false,
		reference: 'SELECT reported_on, cryptid, location_id, witness_id FROM sightings'
	},
	{
		id: 'l2',
		kind: 'sql',
		title: '2. This year, in order',
		brief:
			'This year looks empty. Show me only 2026, oldest report first. If the footprints vanished, I want to watch them leave.',
		task: 'Return reported_on, cryptid, and witness_id for sightings in 2026 only, oldest date first. Row order is part of the answer.',
		hints: {
			nudge: 'Keep only this year’s rows, then put them in date order. The date is text. There is no year column.',
			pattern:
				"Keep rows whose date starts with 2026, then ORDER BY reported_on. reported_on LIKE '2026%' or strftime('%Y', reported_on) = '2026'. A filter without ORDER BY is the right pile in the wrong sequence.",
			skeleton:
				"SELECT reported_on, cryptid, witness_id\nFROM sightings\nWHERE reported_on LIKE ___\nORDER BY ___"
		},
		notes: {
			tools: 'WHERE, matching text dates, ORDER BY',
			order: 'SELECT → FROM → WHERE → ORDER BY.',
			items: [
				{
					name: 'WHERE',
					text: 'WHERE keeps only the rows that pass a test, and throws out the rest. It is written after FROM. Put it before FROM and SQLite will not read the rest.',
					examples: [
						{
							sql: "SELECT name FROM witnesses WHERE reliability = 'high' ORDER BY name"
						}
					]
				},
				{
					name: 'Text dates',
					text: "Dates here are stored as TEXT, shaped like 2026-03-14. There is no year column. Two ways to match a year: reported_on LIKE '2026%', where % means anything after, or strftime('%Y', reported_on) = '2026'.",
					examples: [
						{
							sql: "SELECT reported_on FROM sightings WHERE reported_on LIKE '2025-12%'"
						}
					]
				},
				{
					name: 'ORDER BY',
					text: 'ORDER BY sorts the result. ASC is the default: oldest or smallest first. DESC is the reverse. Without ORDER BY, row order is not guaranteed, and this desk will not accept a shuffled pile when the task asked for an order.',
					examples: []
				}
			]
		},
		why: 'The list ends in March because that is the last month in the file.',
		starter: 'SELECT reported_on, cryptid, witness_id\nFROM sightings',
		orderMatters: true,
		reference: `SELECT reported_on, cryptid, witness_id
FROM sightings
WHERE reported_on >= '2026-01-01' AND reported_on < '2027-01-01'
ORDER BY reported_on`
	},
	{
		id: 'l3',
		kind: 'sql',
		title: '3. Count the months',
		brief:
			'A long list is not an answer. Count the sightings in each month of each year. I want the year, the month, and the count.',
		task: 'One row per year and month. Three columns, in order: year (2025), month (01, 02, 03), and the number of sightings. Use every row in sightings. Order does not matter.',
		hints: {
			nudge: 'You need one row per year-month. Something has to sort the rows into piles before you count.',
			pattern:
				"strftime('%Y', reported_on) is the year. strftime('%m', reported_on) is the month, with the leading zero. GROUP BY both, and COUNT(*).",
			skeleton: 'SELECT ___ AS year, ___ AS month, COUNT(*)\nFROM sightings\nGROUP BY ___, ___'
		},
		notes: {
			tools: 'COUNT(*), GROUP BY, strftime, AS',
			order: 'SELECT → FROM → WHERE → GROUP BY → ORDER BY.',
			items: [
				{
					name: 'COUNT(*)',
					text: 'COUNT(*) counts rows. On its own it squashes the whole table into one row with one total. That is the usual beginner mistake: one number, when the task wanted a number per group.',
					examples: [{ sql: 'SELECT COUNT(*) FROM witnesses' }]
				},
				{
					name: 'GROUP BY',
					text: 'GROUP BY splits the rows into piles first. Then COUNT(*) gives one total per pile, so you get one row per group instead of one row for the whole table.',
					examples: [
						{
							sql: 'SELECT reliability, COUNT(*) AS people FROM witnesses GROUP BY reliability'
						}
					]
				},
				{
					name: 'strftime and AS',
					text: "strftime pulls part of a text date. '%Y' is the year. '%m' is the month, with a leading zero, so March is 03. AS gives that column a readable name.",
					examples: [
						{
							sql: "SELECT strftime('%Y', reported_on) AS year FROM sightings LIMIT 5"
						}
					]
				}
			]
		},
		why: 'January, February, and March match last year. April through December of this year are not small. They are missing.',
		starter: `SELECT
  strftime('%Y', reported_on) AS year,
  strftime('%m', reported_on) AS month,
  COUNT(*) AS sightings
FROM sightings`,
		orderMatters: false,
		reference: `SELECT
  strftime('%Y', reported_on) AS year,
  strftime('%m', reported_on) AS month,
  COUNT(*) AS sightings
FROM sightings
GROUP BY year, month`
	},
	{
		id: 'l4',
		kind: 'sql',
		title: '4. Who filed them',
		brief:
			'Numbers do not file themselves. Attach the witness name and their notes to every 2026 sighting, oldest first. Somebody in this office has a hobby.',
		task: 'Join sightings to witnesses. For 2026 only, return reported_on, cryptid, the witness name, and their notes, oldest first. Row order matters.',
		hints: {
			nudge: 'The name and the notes live on a different table. You have to glue that table onto the sightings.',
			pattern:
				'JOIN witnesses ON witnesses.id = sightings.witness_id. The columns are the date, the cryptid, witnesses.name, and witnesses.notes. Filter to 2026 and ORDER BY the date.',
			skeleton:
				'SELECT s.reported_on, s.cryptid, w.___, w.___\nFROM sightings s\nJOIN witnesses w ON ___\nWHERE ___\nORDER BY ___'
		},
		notes: {
			tools: 'JOIN ... ON, table prefixes, table aliases',
			order: 'SELECT → FROM → JOIN → ON → WHERE → GROUP BY → ORDER BY.',
			items: [
				{
					name: 'JOIN and ON',
					text: 'A JOIN glues two tables together side by side. ON says which columns must match, for example sightings.location_id = locations.id. Rows that do not match are left out.',
					examples: []
				},
				{
					name: 'Prefixes and aliases',
					text: 'Once two tables are involved, prefix columns with the table name, because both tables have an id. locations.site_name is clear. id by itself is not. An alias shortens the name: FROM sightings s JOIN locations l ON s.location_id = l.id, then s.cryptid and l.site_name. No comma after the last column in SELECT. A comma there tells SQLite another column is coming.',
					examples: [
						{
							sql: 'SELECT s.reported_on, s.cryptid, l.site_name FROM sightings s JOIN locations l ON s.location_id = l.id LIMIT 10'
						}
					]
				}
			]
		},
		why: 'Read Peg Bramble’s notes. She logs every sighting as Bigfoot, so the pile is not only short. Part of it is mislabeled.',
		starter: 'SELECT reported_on, cryptid\nFROM sightings',
		orderMatters: true,
		reference: `SELECT s.reported_on, s.cryptid, w.name, w.notes
FROM sightings AS s
JOIN witnesses AS w ON w.id = s.witness_id
WHERE s.reported_on >= '2026-01-01' AND s.reported_on < '2027-01-01'
ORDER BY s.reported_on`
	},
	{
		id: 'l5',
		kind: 'chart',
		title: '5. Did they drop?',
		brief:
			'The clerk already counted each month. Did the sightings drop, or did the file stop? Make a chart that shows this year against last year.',
		task: 'Using monthly_counts, chart whether 2026 fell off compared with 2025. The question is about change over months.',
		hints: {
			nudge: 'This is a question about change over months. Both years need to be on the same picture.',
			pattern:
				'Months are a timeline. Put month on the horizontal axis, sightings on the vertical axis, and draw a separate line for each year.',
			skeleton: 'Chart: ___. Horizontal: ___. Vertical: ___. Series: ___.'
		},
		notes: {
			tools: 'line charts, series',
			order: '',
			items: [
				{
					name: 'Line chart',
					text: 'Use a line chart when the question is about change over time. Time goes on the horizontal axis. The line is how you see a drop, or the lack of one.',
					examples: []
				},
				{
					name: 'Series',
					text: 'Series draws one line per value, so you can compare groups such as years. Year as the series puts 2025 and 2026 on the same chart.',
					examples: []
				},
				{
					name: 'The views',
					text: 'monthly_counts and cryptid_counts are pre-counted summaries. Handy for charts. They cannot give you an individual sighting.',
					examples: []
				}
			]
		},
		why: 'For the months that exist, this year sits on top of last year, then stops. The Yeti compared a full year with a year that was only typed in through March.',
		query: 'SELECT year, month, sightings FROM monthly_counts ORDER BY year, month',
		fields: [
			{ name: 'year', label: 'Year' },
			{ name: 'month', label: 'Month' },
			{ name: 'sightings', label: 'Sightings' }
		],
		accepted: [{ mark: 'line', x: 'month', y: 'sightings', series: 'year' }],
		fieldHint:
			'The line fits this question, but the fields do not. Put month on the horizontal axis, sightings on the vertical axis, and split one line per year.',
		wrongMark: {
			line: '',
			bar: 'A bar compares categories that sit side by side. Months are a timeline, and you need to see whether this year follows last year. Use a line.',
			dot: 'Dots leave the months unconnected, so a drop is easy to miss. Use a line.'
		}
	},
	{
		id: 'l6',
		kind: 'chart',
		title: '6. The tall name',
		brief:
			'Fine. The year is not the only mess. The clerk also counted cryptids. One name is eating the pile. Do not use the same kind of chart as last time.',
		task: 'Using cryptid_counts, show which cryptid has the most reports. These are categories, not a timeline.',
		hints: {
			nudge: 'These are names, not months. Pick the chart that compares categories, and do not split it into series.',
			pattern:
				'Names do not belong on a line. Use a bar with the cryptid on the horizontal axis and sightings as the height. Leave the series empty.',
			skeleton: 'Chart: ___. Horizontal: ___. Vertical: ___. Series: none.'
		},
		notes: {
			tools: 'bar charts',
			order: '',
			items: [
				{
					name: 'Bar chart',
					text: 'Use a bar chart for comparing categories that have no natural order. Categories go on one axis and the counts on the other. A line means time. A bar means categories. Last challenge was a timeline. This one is a pile of names.',
					examples: []
				}
			]
		},
		why: 'Bigfoot is the tall bar because Peg files that name on her reports, not because the woods filled up with one species.',
		query: 'SELECT cryptid, sightings FROM cryptid_counts ORDER BY cryptid',
		fields: [
			{ name: 'cryptid', label: 'Cryptid' },
			{ name: 'sightings', label: 'Sightings' }
		],
		accepted: [{ mark: 'bar', x: 'cryptid', y: 'sightings' }],
		fieldHint:
			'A bar is the right picture, but the axes are not. Put the cryptid on the horizontal axis and sightings on the vertical axis. Leave the series empty.',
		wrongMark: {
			line: 'A line connects points as if their order meant something. Cryptid names are categories, not months. Use a bar.',
			bar: '',
			dot: 'Dots do not make the tallest pile obvious. Use a bar.'
		}
	}
];

export function levelById(id: string): Level {
	const level = levels.find((item) => item.id === id);
	return level ?? levels[0];
}
