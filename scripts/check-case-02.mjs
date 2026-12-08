import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { backsEvidence, backsMotive, backsSuspect } from '../src/lib/cryptid/case-02.ts';
import { compareTop } from '../src/lib/cryptid/gradeSql.ts';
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

const sql = readFileSync(new URL('../static/cryptid/case-02.sql', import.meta.url), 'utf8');
const source = readFileSync(new URL('../src/lib/cryptid/case-02.ts', import.meta.url), 'utf8');
const SQL = await initSqlJs();
const db = new SQL.Database();
db.exec(sql);

function table(query) {
	const result = db.exec(query);
	return result[0] ?? { columns: [], values: [] };
}

const references = [...source.matchAll(/reference:\s*(`[\s\S]*?`|'[^']*')/g)].map((match) =>
	Function(`return ${match[1]}`)()
);
assert(references.length === 5, `expected 5 reference queries, found ${references.length}`);

const queries = {
	spike: `SELECT report_year, COUNT(*) AS sightings
FROM sightings
WHERE county = 'Willow Creek'
GROUP BY report_year
ORDER BY report_year`,
	top: `SELECT witness_id, COUNT(*) AS reports
FROM sightings
WHERE county = 'Willow Creek'
GROUP BY witness_id
ORDER BY reports DESC
LIMIT 5`,
	name: `SELECT w.name, w.occupation, s.sighting_date, s.evidence_type
FROM sightings s
JOIN witnesses w ON s.witness_id = w.witness_id
WHERE s.witness_id = 17`,
	having: `SELECT w.name, COUNT(*) AS reports
FROM sightings s
JOIN witnesses w ON s.witness_id = w.witness_id
GROUP BY w.name
HAVING COUNT(*) >= 5`,
	split: `SELECT w.name, s.evidence_type, COUNT(*) AS n
FROM sightings s
JOIN witnesses w ON s.witness_id = w.witness_id
WHERE w.name IN ('Dale Huckabee', 'Marge Ellison')
GROUP BY w.name, s.evidence_type`
};

for (const query of Object.values(queries)) {
	assert(
		references.some(
			(reference) => reference.replace(/\s+/g, ' ').trim() === query.replace(/\s+/g, ' ').trim()
		),
		'a spec query is missing from the case file'
	);
}

assert(table('SELECT witness_id FROM witnesses').values.length === 30, 'expected 30 witnesses');
const sightingCount = table('SELECT sighting_id FROM sightings').values.length;
assert(
	sightingCount >= 160 && sightingCount <= 180,
	`expected about 170 sightings, found ${sightingCount}`
);

const years = table(queries.spike);
assert(years.values.length === 9, 'Willow Creek should have 9 year rows');
const yearMap = new Map(years.values.map((row) => [row[0], row[1]]));
for (const [year, count] of [
	[2018, 2],
	[2019, 3],
	[2020, 3],
	[2021, 3],
	[2022, 3],
	[2023, 3],
	[2024, 3],
	[2025, 44],
	[2026, 20]
]) {
	assert(yearMap.get(year) === count, `Willow Creek ${year} should be ${count}`);
}

const otherYears = table(
	"SELECT report_year, COUNT(*) FROM sightings WHERE county != 'Willow Creek' GROUP BY report_year ORDER BY report_year"
);
for (const row of otherYears.values) {
	const count = Number(row[1]);
	assert(count >= 9 && count <= 20, `other counties in ${row[0]} should stay low, found ${count}`);
}

const dale = table(
	'SELECT name, occupation, first_report_date FROM witnesses WHERE witness_id = 17'
).values[0];
assert(dale[0] === 'Dale Huckabee', 'witness 17 should be Dale Huckabee');
assert(dale[1] === 'Owner, Big Foot Forward Tours', 'Dale occupation drifted');
assert(dale[2] === '2025-04-12', 'Dale first_report_date should be 2025-04-12');

const daleRows = table(
	'SELECT sighting_date, evidence_type, credibility, county, location_desc FROM sightings WHERE witness_id = 17 ORDER BY sighting_date'
);
assert(daleRows.values.length === 51, 'Dale should have 51 sightings');
assert(daleRows.values[0][0] === '2025-04-19', 'Dale first sighting should be 2025-04-19');
assert(
	daleRows.values.every((row) => row[1] === 'footprint'),
	'Dale should only file footprints'
);
assert(
	daleRows.values.every((row) => row[2] === 1 || row[2] === 2),
	'Dale credibility should be 1 or 2'
);
assert(
	daleRows.values.every((row) => row[3] === 'Willow Creek'),
	'Dale should only file Willow Creek'
);
const ridge = daleRows.values.filter((row) => row[4] === 'Huckabee Ridge').length;
assert(ridge > daleRows.values.length / 2, 'Dale locations should mostly be Huckabee Ridge');

const named = table(queries.name);
assert(named.values.length === 51, 'the name query should return 51 rows');
assert(
	named.values.every(
		(row) => row[0] === 'Dale Huckabee' && row[1] === 'Owner, Big Foot Forward Tours'
	),
	'the name query should be Dale and his tour business'
);
assert(
	named.values.every((row) => row[3] === 'footprint'),
	'the name query should be all footprints'
);

const top = table(queries.top);
assert(top.values.length === 5, 'top reporters should be 5 rows');
assert(
	top.values[0][0] === 17 && top.values[0][1] === 51,
	'first reporter should be witness 17 with 51'
);
const sixth = table(
	"SELECT witness_id, COUNT(*) AS reports FROM sightings WHERE county = 'Willow Creek' GROUP BY witness_id ORDER BY reports DESC LIMIT 6"
);
assert(
	Number(sixth.values[4][1]) > Number(sixth.values[5][1]),
	'the fifth count should beat the sixth'
);

const tied = {
	columns: top.columns,
	values: [top.values[0], top.values[2], top.values[1], top.values[3], top.values[4]]
};
const graded = compareTop(tied, { columns: top.columns, values: top.values });
assert(graded.ok, 'tied top-5 rows in another order should pass');
const reversed = compareTop(
	{ columns: top.columns, values: [...top.values].reverse() },
	{ columns: top.columns, values: top.values }
);
assert(!reversed.ok, 'a reversed top 5 should fail');

const having = table(queries.having);
assert(having.values.length === 2, 'HAVING should return exactly two witnesses');
const havingMap = new Map(having.values.map((row) => [row[0], row[1]]));
assert(havingMap.get('Dale Huckabee') === 51, 'HAVING should count Dale at 51');
assert(havingMap.get('Marge Ellison') === 9, 'HAVING should count Marge at 9');

const over = table(
	'SELECT witness_id, COUNT(*) n FROM sightings WHERE witness_id NOT IN (4, 17) GROUP BY witness_id HAVING n >= 5'
);
assert(over.values.length === 0, 'everyone else should have fewer than 5 sightings');

const marge = table("SELECT occupation FROM witnesses WHERE name = 'Marge Ellison'").values[0];
assert(marge[0] === 'Retired park ranger', 'Marge occupation drifted');
const margeRows = table(
	'SELECT report_year, evidence_type, credibility FROM sightings WHERE witness_id = 4'
);
assert(margeRows.values.length === 9, 'Marge should have 9 sightings');
const margeYears = new Set(margeRows.values.map((row) => row[0]));
assert(
	margeYears.has(2018) && margeYears.has(2025) && !margeYears.has(2026),
	'Marge should span 2018–2025'
);
assert(
	new Set(margeRows.values.map((row) => row[1])).size >= 4,
	'Marge should have at least 4 evidence types'
);
assert(
	margeRows.values.every((row) => row[2] >= 3 && row[2] <= 5),
	'Marge credibility should be 3 to 5'
);

const split = table(queries.split);
const daleSplit = split.values.filter((row) => row[0] === 'Dale Huckabee');
const margeSplit = split.values.filter((row) => row[0] === 'Marge Ellison');
assert(
	daleSplit.length === 1 && daleSplit[0][1] === 'footprint' && daleSplit[0][2] === 51,
	'Dale should be one footprint row'
);
assert(margeSplit.length >= 4, 'Marge should have 4 or more evidence rows');

const whereCount = executeSelect(
	db,
	`SELECT w.name, COUNT(*) AS reports
FROM sightings s
JOIN witnesses w ON s.witness_id = w.witness_id
WHERE COUNT(*) >= 5
GROUP BY w.name`
);
assert(
	whereCount.error === "WHERE filters rows before they're grouped. You need to filter the groups.",
	`WHERE COUNT(*) should open the HAVING coaching, got ${whereCount.error}`
);

const dalePin = {
	id: 'dale',
	caseId: 'case-02',
	levelId: 'c2-3',
	sql: '',
	columns: ['name', 'occupation', 'sighting_date', 'evidence_type'],
	values: named.values
};
assert(backsSuspect([dalePin]), 'Dale pin should back the suspect');
assert(backsMotive([dalePin]), 'Dale pin should back the motive');
assert(backsEvidence([dalePin]), '51 footprint rows should back the evidence');
assert(!backsMotive([]), 'motive should fail with no pins');
const countPin = {
	id: 'count',
	caseId: 'case-02',
	levelId: 'c2-5',
	sql: '',
	columns: ['name', 'evidence_type', 'n'],
	values: [['Dale Huckabee', 'footprint', 51]]
};
assert(backsEvidence([countPin]), 'a footprint count of 51 should back the evidence');
assert(!backsMotive([countPin]), 'a count pin should not back the motive');

if (failed > 0) {
	console.error(`${failed} case 2 check(s) failed`);
	process.exit(1);
}
console.log('Willow Creek case file matches the planted pattern.');
