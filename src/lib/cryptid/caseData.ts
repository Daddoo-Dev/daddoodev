import { executeSelect } from './query';
import { getDatabase } from './engine';
import type { ChartLevel, ChartRow, SchemaTable } from './types';

const blurbs: Record<string, string> = {
	sightings: 'One row per report.',
	locations: 'Where it was seen.',
	witnesses: 'Who filed it.',
	monthly_counts: 'Sightings per month. The clerk already counted them.',
	cryptid_counts: 'Sightings per cryptid. The clerk already counted them.'
};

export function readSchema(extra: Record<string, string> = {}): SchemaTable[] {
	const labels = { ...blurbs, ...extra };
	const db = getDatabase();
	const listed = executeSelect(
		db,
		"SELECT name, type FROM sqlite_master WHERE type IN ('table', 'view') AND name NOT LIKE 'sqlite_%' ORDER BY type, name"
	);
	if (listed.error || !listed.table) return [];
	return listed.table.values.flatMap((row) => {
		const name = String(row[0] ?? '');
		const kind = row[1] === 'view' ? 'view' : 'table';
		if (!/^[a-z_]+$/.test(name)) return [];
		const info = db.exec(`PRAGMA table_info(${name})`);
		const columns = (info[0]?.values ?? []).map((column) => ({
			name: String(column[1] ?? ''),
			type: String(column[2] ?? '')
		}));
		const sample = executeSelect(db, `SELECT * FROM ${name} LIMIT 3`);
		return [
			{
				name,
				kind,
				blurb: labels[name] ?? '',
				columns,
				sample: sample.table ?? { columns: columns.map((column) => column.name), values: [] }
			}
		];
	});
}

export function readChartRows(level: ChartLevel): ChartRow[] {
	const outcome = executeSelect(getDatabase(), level.query);
	const table = outcome.table;
	if (outcome.error || !table) return [];
	return table.values.map((row) => {
		const record: ChartRow = {};
		table.columns.forEach((column, index) => {
			record[column] = row[index] ?? null;
		});
		return record;
	});
}
