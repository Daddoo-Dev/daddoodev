import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { compareResults } from '../src/lib/cryptid/gradeSql.ts';
import { nextOpener, openerLines } from '../src/lib/cryptid/openers.ts';
import { noHintsStamp } from '../src/lib/cryptid/stamps.ts';
import { executeSelect } from '../src/lib/cryptid/query.ts';

const require = createRequire(import.meta.url);
const initSqlJs = require('sql.js');

let failed = 0;

function assert(condition, message) {
	if (!condition) {
		failed += 1;
		console.error(message);
	}
}

const sql = readFileSync(new URL('../static/cryptid/case-01.sql', import.meta.url), 'utf8');
const source = readFileSync(new URL('../src/lib/cryptid/case-01.ts', import.meta.url), 'utf8');
const SQL = await initSqlJs();
const db = new SQL.Database();
db.exec(sql);

function table(query) {
	const result = db.exec(query);
	return result[0] ?? { columns: [], values: [] };
}

function count(query) {
	return table(query).values.length;
}

const references = [...source.matchAll(/reference:\s*(`[\s\S]*?`|'[^']*')/g)].map((match) =>
	Function(`return ${match[1]}`)()
);

assert(references.length === 4, `expected 4 reference queries, found ${references.length}`);
assert(count('SELECT id FROM sightings') === 106, 'expected 106 sightings');
assert(
	count("SELECT id FROM sightings WHERE reported_on >= '2026-01-01'") === 21,
	'expected 21 rows in 2026'
);
assert(
	count("SELECT id FROM sightings WHERE reported_on >= '2026-04-01'") === 0,
	'2026 should stop in March'
);

const months = table(
	"SELECT strftime('%Y', reported_on), strftime('%m', reported_on), COUNT(*) FROM sightings GROUP BY 1, 2 ORDER BY 1, 2"
);
const monthKey = (year, month) => `${year}-${month}`;
const monthMap = new Map(months.values.map((row) => [monthKey(row[0], row[1]), row[2]]));
for (const month of ['01', '02', '03']) {
	assert(
		monthMap.get(`2025-${month}`) === monthMap.get(`2026-${month}`),
		`month ${month} should match across years`
	);
}
assert(months.values.length === 15, 'expected 15 year-month groups');

const peg = table("SELECT cryptid FROM sightings WHERE witness_id = 2 AND cryptid != 'Bigfoot'");
assert(peg.values.length === 0, 'Peg should only file Bigfoot');

const cryptids = table(
	'SELECT cryptid, COUNT(*) AS n FROM sightings GROUP BY cryptid ORDER BY n DESC'
);
assert(cryptids.values[0][0] === 'Bigfoot', 'Bigfoot should be the tallest category');
assert(cryptids.values[0][1] > cryptids.values[1][1], 'Bigfoot should beat the next cryptid');

const dates = table('SELECT reported_on FROM sightings');
assert(
	new Set(dates.values.map((row) => row[0])).size === dates.values.length,
	'dates should be unique'
);

const unordered = table(
	"SELECT reported_on, cryptid, witness_id FROM sightings WHERE reported_on >= '2026-01-01' AND reported_on < '2027-01-01'"
);
const ordered = table(`${unordered.columns.length ? references[1] : references[1]}`);
const orderedDates = ordered.values.map((row) => row[0]);
const sortedDates = [...orderedDates].sort();
assert(orderedDates.join() === sortedDates.join(), 'L2 reference should be date order');
assert(
	unordered.values.map((row) => row[0]).join() !== orderedDates.join(),
	'2026 rows should not already be in date order, so ORDER BY is required'
);

assert(table(references[0]).values.length === 106, 'L1 reference row count');
assert(table(references[0]).columns.length === 4, 'L1 reference column count');
assert(table(references[2]).values.length === 15, 'L3 reference row count');
assert(table(references[3]).values.length === 21, 'L4 reference row count');
assert(
	table(references[3]).values.some((row) =>
		String(row[3]).includes('Logs every sighting as Bigfoot')
	),
	'L4 should surface Peg’s notes'
);

const examples = [
	'SELECT name, reliability FROM witnesses',
	"SELECT name FROM witnesses WHERE reliability = 'high' ORDER BY name",
	"SELECT reported_on FROM sightings WHERE reported_on LIKE '2025-12%'",
	'SELECT COUNT(*) FROM witnesses',
	'SELECT reliability, COUNT(*) AS people FROM witnesses GROUP BY reliability',
	"SELECT strftime('%Y', reported_on) AS year FROM sightings LIMIT 5",
	'SELECT s.reported_on, s.cryptid, l.site_name FROM sightings s JOIN locations l ON s.location_id = l.id LIMIT 10'
];
for (const example of examples) {
	assert(count(example) > 0, `example returned no rows: ${example}`);
}
assert(count('SELECT COUNT(*) FROM witnesses') === 1, 'COUNT(*) on witnesses is one row');
assert(
	count('SELECT reliability, COUNT(*) AS people FROM witnesses GROUP BY reliability') === 3,
	'reliability has three groups'
);

function mainError(sql) {
	const outcome = executeSelect(db, sql);
	assert(outcome.error, `expected the main editor to coach: ${sql}`);
	return outcome.error ?? '';
}

const whereBefore = mainError('SELECT reported_on, cryptid WHERE year = 2026 FROM sightings');
assert(
	whereBefore === 'WHERE goes after FROM. Order is SELECT → FROM → WHERE → ORDER BY.',
	`WHERE before FROM: ${whereBefore}`
);
const groupBefore = mainError('SELECT * GROUP BY cryptid FROM sightings');
assert(
	groupBefore ===
		'GROUP BY goes after FROM. Order is SELECT → FROM → WHERE → GROUP BY → ORDER BY.',
	`GROUP BY before FROM: ${groupBefore}`
);
const orderBefore = mainError('SELECT * ORDER BY cryptid FROM sightings');
assert(
	orderBefore ===
		'ORDER BY goes after FROM. Order is SELECT → FROM → WHERE → GROUP BY → ORDER BY.',
	`ORDER BY before FROM: ${orderBefore}`
);
const missingYear = mainError('SELECT year FROM sightings');
assert(
	missingYear ===
		'sightings has no year column. The year is inside reported_on. Check the Bureau Handbook.',
	`missing year: ${missingYear}`
);
const ambiguous = mainError(
	'SELECT id FROM sightings JOIN witnesses ON sightings.witness_id = witnesses.id'
);
assert(
	ambiguous === 'Both tables have that column. Prefix it: sightings.id or witnesses.id.',
	`ambiguous column: ${ambiguous}`
);
const trailingComma = mainError('SELECT reported_on, cryptid, FROM sightings');
assert(
	trailingComma === 'There is a comma before FROM. The last column in SELECT does not get one.',
	`trailing comma: ${trailingComma}`
);

const countedSql =
	"SELECT strftime('%Y', reported_on) AS year, strftime('%m', reported_on) AS month, COUNT(*) AS sightings FROM sightings";
const groupedSql = `${countedSql} GROUP BY year, month`;
const counted = executeSelect(db, countedSql);
const grouped = executeSelect(db, groupedSql);
assert(counted.table && grouped.table, 'aggregate fixtures should return tables');
const countedGrade = compareResults(counted.table, grouped.table, false, countedSql);
assert(
	countedGrade.ok === false &&
		countedGrade.message ===
			'One row usually means you counted everything at once. GROUP BY splits it into piles first.',
	`aggregate without GROUP BY: ${countedGrade.message}`
);

const unorderedSql =
	"SELECT reported_on, cryptid, witness_id FROM sightings WHERE reported_on >= '2026-01-01' AND reported_on < '2027-01-01'";
const unorderedRows = executeSelect(db, unorderedSql);
const orderedRows = executeSelect(db, references[1]);
assert(unorderedRows.table && orderedRows.table, 'order fixtures should return tables');
const orderGrade = compareResults(unorderedRows.table, orderedRows.table, true, unorderedSql);
assert(
	orderGrade.ok === false && orderGrade.message === 'Right rows, wrong order. Did you ORDER BY?',
	`wrong order: ${orderGrade.message}`
);

const solvedAll = ['l1', 'l2', 'l3', 'l4', 'l5', 'l6'];
assert(
	noHintsStamp({ hintsTracked: false, solved: solvedAll, clerkAsked: [] }, solvedAll) === 'hidden',
	'a save from before hint tracking should hide the no-hints stamp'
);
assert(
	noHintsStamp({ hintsTracked: true, solved: solvedAll, clerkAsked: [] }, solvedAll) === 'earned',
	'a tracked run with no favors should earn the stamp'
);
assert(
	noHintsStamp({ hintsTracked: true, solved: solvedAll, clerkAsked: ['l2'] }, solvedAll) === 'open',
	'a tracked run that asked the clerk should leave the stamp unearned'
);

const heard = [];
for (let index = 0; index < openerLines().length * 2; index += 1) heard.push(nextOpener());
assert(new Set(heard).size === openerLines().length, 'the rotation should use every opener');
for (let index = 1; index < heard.length; index += 1) {
	assert(heard[index] !== heard[index - 1], 'an opener repeated back to back');
}

if (failed > 0) {
	console.error(`${failed} check(s) failed`);
	process.exit(1);
}
console.log('Cryptid case file matches the lesson.');
