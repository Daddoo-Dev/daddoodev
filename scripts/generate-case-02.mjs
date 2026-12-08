/**
 * Seeded case file for The Hoaxer of Willow Creek.
 * Counts are planted. The seed only jitters noise dates and place names.
 *
 * Other counties total 88 rows: 10 a year for 2018–2024 and 9 for 2025–2026.
 * Thirty witnesses capped at 4 reports each (except Dale and Marge) cannot
 * also fill 10 other-county reports in all nine years. 9 still sits under the spike.
 *
 * Run: npm run cryptid:case2
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const SEED = 20260412;

function mulberry32(seed) {
	let state = seed >>> 0;
	return () => {
		state = (state + 0x6d2b79f5) >>> 0;
		let t = Math.imul(state ^ (state >>> 15), state | 1);
		t = (t + Math.imul(t ^ (t >>> 7), state | 61)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

function sqlString(value) {
	return `'${String(value).replaceAll("'", "''")}'`;
}

function iso(year, month, day) {
	return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function addDays(year, month, day, plus) {
	const date = new Date(Date.UTC(year, month - 1, day + plus));
	return iso(date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate());
}

const rand = mulberry32(SEED);
const towns = ['Willow Creek', 'Pine Hollow', 'Cedar Falls', 'Elk Ridge'];
const evidence = ['footprint', 'photo', 'audio', 'hair_sample', 'eyewitness'];
const places = [
	'behind the ranger station',
	'at the creek bend',
	'by the gravel pit',
	'along the fire road',
	'near the old logging road'
];
const names = [
	'Ada Moss',
	'Ben Cotter',
	'Cora Hale',
	'Drew Pell',
	'Edna Brooks',
	'Finn Adler',
	'Greta Holm',
	'Hank Voss',
	'Ida Crowe',
	'Jules Hart',
	'Kit Moreno',
	'Lila Brooks',
	'Mac Yeung',
	'Nia Park',
	'Owen Blake',
	'Paz Ortega',
	'Quinn Dale',
	'Rosa Nguyen',
	'Samir Cole',
	'Tess Adler',
	'Uma Shah',
	'Vic Romano',
	'Willa Kent',
	'Yara Singh',
	'Zed Palmer',
	'Bea Quint',
	'Hal Russo',
	'June Pell'
];
const jobs = [
	'Baker',
	'Mail carrier',
	'School librarian',
	'Mechanic',
	'Nurse',
	'High school teacher',
	'Grocer',
	'Carpenter',
	'Diner cook',
	'Bus driver',
	'Florist',
	'Accountant',
	'Firefighter',
	'Choir director',
	'Surveyor',
	'Barber',
	'Innkeeper',
	'Electrician',
	'Pharmacist',
	'Line cook',
	'Farrier',
	'Desk clerk',
	'Beekeeper',
	'Plumber',
	'Choir pianist',
	'Butcher',
	'Tailor',
	'Game warden'
];

const quietIds = [6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 18, 19, 20, 21, 22, 23, 24, 25];
const absentIds = [26, 27, 28, 29, 30];
const otherCounties = ['Pine Hollow', 'Cedar Falls', 'Elk Ridge'];

const witnesses = [];
let nameCursor = 0;
for (let id = 1; id <= 30; id += 1) {
	if (id === 17) {
		witnesses.push([
			17,
			'Dale Huckabee',
			'Willow Creek',
			'Owner, Big Foot Forward Tours',
			'2025-04-12'
		]);
		continue;
	}
	if (id === 4) {
		witnesses.push([4, 'Marge Ellison', 'Cedar Falls', 'Retired park ranger', '2018-03-04']);
		continue;
	}
	const name = names[nameCursor];
	const job = jobs[nameCursor];
	nameCursor += 1;
	witnesses.push([id, name, towns[id % towns.length], job, iso(2018, 6, (id % 27) + 1)]);
}

if (nameCursor !== names.length) {
	throw new Error(`expected 28 everyday names, used ${nameCursor}`);
}

const sightings = [];

function pushSighting(row) {
	sightings.push(row);
}

function noiseDate(year) {
	const month = year === 2026 ? 1 + Math.floor(rand() * 11) : 1 + Math.floor(rand() * 12);
	const day = 1 + Math.floor(rand() * 28);
	return iso(year, month, day);
}

function noisePlace() {
	return places[Math.floor(rand() * places.length)];
}

const willowWitnesses = [];
for (const id of [1, 2, 3]) {
	for (let copy = 0; copy < 4; copy += 1) willowWitnesses.push(id);
}
for (let copy = 0; copy < 2; copy += 1) willowWitnesses.push(5);
for (const id of quietIds) willowWitnesses.push(id);
if (willowWitnesses.length !== 33) {
	throw new Error(`expected 33 non-Dale Willow Creek reports, built ${willowWitnesses.length}`);
}

let willowCursor = 0;
function takeWillowWitness() {
	const id = willowWitnesses[willowCursor];
	willowCursor += 1;
	return id;
}

const earlyYears = [
	[2018, 2],
	[2019, 3],
	[2020, 3],
	[2021, 3],
	[2022, 3],
	[2023, 3],
	[2024, 3]
];

let noise = 0;
for (const [year, count] of earlyYears) {
	for (let index = 0; index < count; index += 1) {
		pushSighting({
			witnessId: takeWillowWitness(),
			sightingDate: noiseDate(year),
			reportYear: year,
			county: 'Willow Creek',
			locationDesc: noisePlace(),
			evidenceType: evidence[noise % evidence.length],
			credibility: 3 + (noise % 3)
		});
		noise += 1;
	}
}

for (let index = 0; index < 36; index += 1) {
	pushSighting({
		witnessId: 17,
		sightingDate: addDays(2025, 4, 19, index * 7),
		reportYear: 2025,
		county: 'Willow Creek',
		locationDesc: index % 5 === 4 ? 'near the old logging road' : 'Huckabee Ridge',
		evidenceType: 'footprint',
		credibility: index % 2 === 0 ? 1 : 2
	});
}

for (let index = 0; index < 8; index += 1) {
	pushSighting({
		witnessId: takeWillowWitness(),
		sightingDate: noiseDate(2025),
		reportYear: 2025,
		county: 'Willow Creek',
		locationDesc: noisePlace(),
		evidenceType: evidence[noise % evidence.length],
		credibility: 3 + (noise % 3)
	});
	noise += 1;
}

for (let index = 0; index < 15; index += 1) {
	pushSighting({
		witnessId: 17,
		sightingDate: addDays(2026, 1, 8, index * 18),
		reportYear: 2026,
		county: 'Willow Creek',
		locationDesc: index % 5 === 4 ? 'near the old logging road' : 'Huckabee Ridge',
		evidenceType: 'footprint',
		credibility: index % 2 === 0 ? 1 : 2
	});
}

for (let index = 0; index < 5; index += 1) {
	pushSighting({
		witnessId: takeWillowWitness(),
		sightingDate: noiseDate(2026),
		reportYear: 2026,
		county: 'Willow Creek',
		locationDesc: noisePlace(),
		evidenceType: evidence[noise % evidence.length],
		credibility: 3 + (noise % 3)
	});
	noise += 1;
}

if (willowCursor !== willowWitnesses.length) {
	throw new Error('Willow Creek witness queue was not used up');
}

const margeEvidence = [
	'footprint',
	'photo',
	'audio',
	'hair_sample',
	'eyewitness',
	'footprint',
	'photo',
	'audio',
	'hair_sample'
];
const margeYears = [2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025, 2025];
for (let index = 0; index < 9; index += 1) {
	const year = margeYears[index];
	pushSighting({
		witnessId: 4,
		sightingDate: iso(year, 3 + (index % 6), 4 + index),
		reportYear: year,
		county: otherCounties[index % otherCounties.length],
		locationDesc: 'along the ranger trail',
		evidenceType: margeEvidence[index],
		credibility: 3 + (index % 3)
	});
}

const filler = [];
for (let copy = 0; copy < 2; copy += 1) filler.push(5);
for (const id of quietIds) {
	for (let copy = 0; copy < 3; copy += 1) filler.push(id);
}
for (const id of absentIds) {
	for (let copy = 0; copy < 4; copy += 1) filler.push(id);
}
if (filler.length !== 79) {
	throw new Error(`expected 79 filler reports, built ${filler.length}`);
}

const fillerYears = [];
for (const year of [2018, 2019, 2020, 2021, 2022, 2023, 2024]) {
	for (let copy = 0; copy < 9; copy += 1) fillerYears.push(year);
}
for (let copy = 0; copy < 7; copy += 1) fillerYears.push(2025);
for (let copy = 0; copy < 9; copy += 1) fillerYears.push(2026);
if (fillerYears.length !== filler.length) {
	throw new Error('filler years do not match filler witnesses');
}

for (let index = 0; index < filler.length; index += 1) {
	const year = fillerYears[index];
	pushSighting({
		witnessId: filler[index],
		sightingDate: noiseDate(year),
		reportYear: year,
		county: otherCounties[index % otherCounties.length],
		locationDesc: noisePlace(),
		evidenceType: evidence[index % evidence.length],
		credibility: 3 + (index % 3)
	});
}

for (let index = sightings.length - 1; index > 0; index -= 1) {
	const swapAt = Math.floor(rand() * (index + 1));
	const swap = sightings[index];
	sightings[index] = sightings[swapAt];
	sightings[swapAt] = swap;
}

const witnessSql = witnesses
	.map(
		([id, name, town, occupation, firstReport]) =>
			`INSERT INTO witnesses (witness_id, name, town, occupation, first_report_date) VALUES (${id}, ${sqlString(name)}, ${sqlString(town)}, ${sqlString(occupation)}, ${sqlString(firstReport)});`
	)
	.join('\n');

const sightingSql = sightings
	.map(
		(row, index) =>
			`INSERT INTO sightings (sighting_id, witness_id, sighting_date, report_year, county, location_desc, evidence_type, credibility) VALUES (${index + 1}, ${row.witnessId}, ${sqlString(row.sightingDate)}, ${row.reportYear}, ${sqlString(row.county)}, ${sqlString(row.locationDesc)}, ${sqlString(row.evidenceType)}, ${row.credibility});`
	)
	.join('\n');

const sql = `-- Generated by scripts/generate-case-02.mjs
-- Seed ${SEED}. Do not edit by hand. Re-run npm run cryptid:case2.
-- Willow Creek is quiet through 2024, then jumps. Dale Huckabee is witness 17.
-- Marge Ellison is witness 4. Everyone else has 4 reports or fewer.

BEGIN;

CREATE TABLE witnesses (
  witness_id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  town TEXT NOT NULL,
  occupation TEXT NOT NULL,
  first_report_date TEXT NOT NULL
);

CREATE TABLE sightings (
  sighting_id INTEGER PRIMARY KEY,
  witness_id INTEGER NOT NULL REFERENCES witnesses (witness_id),
  sighting_date TEXT NOT NULL,
  report_year INTEGER NOT NULL,
  county TEXT NOT NULL,
  location_desc TEXT NOT NULL,
  evidence_type TEXT NOT NULL,
  credibility INTEGER NOT NULL
);

${witnessSql}

${sightingSql}

COMMIT;
`;

const outDir = join(root, 'static', 'cryptid');
mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, 'case-02.sql'), sql);
console.log(`Wrote ${sightings.length} sightings to static/cryptid/case-02.sql`);
