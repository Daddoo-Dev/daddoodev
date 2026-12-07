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
		hint: 'Name those four columns. SELECT * brings the whole folder, and this desk does not want the whole folder.',
		why: 'SELECT chooses columns. The other fields are still in the table. You only asked for the four the Yeti can stand to look at.',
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
		hint: 'Keep rows whose date starts with 2026, then ORDER BY reported_on. A filter without ORDER BY is the right pile in the wrong sequence.',
		why: 'WHERE throws out every year that is not 2026. ORDER BY is the only time row order counts. The list ends in March because that is the last month in the file.',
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
		hint: "strftime('%Y', reported_on) is the year. strftime('%m', reported_on) is the month, with the leading zero. GROUP BY both, and COUNT(*).",
		why: 'GROUP BY makes one row per year-month, and COUNT(*) counts the reports in that pile. January, February, and March match last year. April through December of this year are not small. They are missing.',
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
		hint: 'JOIN witnesses ON witnesses.id = sightings.witness_id. The columns are the date, the cryptid, witnesses.name, and witnesses.notes. Filter to 2026 and ORDER BY the date.',
		why: 'JOIN lines a sighting up with the person who filed it, using witness_id. Read Peg Bramble’s notes. She logs every sighting as Bigfoot, so the pile is not only short. Part of it is mislabeled.',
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
		hint: 'Months are a timeline. Put month on the horizontal axis, sightings on the vertical axis, and draw a separate line for each year.',
		why: 'A line is for change over time. For the months that exist, this year sits on top of last year, then stops. The Yeti compared a full year with a year that was only typed in through March.',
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
		hint: 'Names do not belong on a line. Use a bar with the cryptid on the horizontal axis and sightings as the height. Leave the series empty.',
		why: 'A bar is for categories. Bigfoot is the tall bar because Peg files that name on her reports, not because the woods filled up with one species. The question picked the chart.',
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
