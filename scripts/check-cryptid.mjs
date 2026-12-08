import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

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

if (failed > 0) {
	console.error(`${failed} check(s) failed`);
	process.exit(1);
}
console.log('Cryptid case file matches the lesson.');
