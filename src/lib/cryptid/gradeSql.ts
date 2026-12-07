import type { Grade, ResultTable, SqlValue } from './types';

function cellKey(value: SqlValue): string {
	if (value === null) return '';
	if (typeof value === 'number') return String(value);
	const text = value.trim();
	if (/^-?\d+$/.test(text) && !/^0\d/.test(text)) return String(Number(text));
	if (/^-?\d+\.\d+$/.test(text)) {
		const numeric = Number(text);
		return Number.isFinite(numeric) ? String(numeric) : text;
	}
	return text;
}

function rowKey(row: SqlValue[]): string {
	return JSON.stringify(row.map(cellKey));
}

function sameMultiset(player: SqlValue[][], reference: SqlValue[][]): boolean {
	const left = player.map(rowKey).sort();
	const right = reference.map(rowKey).sort();
	if (left.length !== right.length) return false;
	return left.every((key, index) => key === right[index]);
}

function columnProblem(player: SqlValue[][], reference: SqlValue[][]): string | null {
	const width = reference[0]?.length ?? 0;
	for (let column = 0; column < width; column += 1) {
		const expected = new Set(reference.map((row) => cellKey(row[column] ?? null)));
		const unexpected = player
			.map((row) => cellKey(row[column] ?? null))
			.filter((value) => !expected.has(value));
		if (unexpected.length > 0) {
			return `Column ${column + 1} has a value this question did not ask for (for example ${unexpected[0]}).`;
		}
	}
	return null;
}

function firstRowDiff(player: SqlValue[][], reference: SqlValue[][]): string {
	const limit = Math.min(player.length, reference.length);
	for (let row = 0; row < limit; row += 1) {
		const got = player[row].map(cellKey);
		const expected = reference[row].map(cellKey);
		for (let column = 0; column < expected.length; column += 1) {
			if (got[column] !== expected[column]) {
				return `Row ${row + 1}, column ${column + 1} does not match. Expected ${expected[column] === '' ? 'an empty value' : expected[column]}, and got ${got[column] === '' ? 'an empty value' : got[column]}.`;
			}
		}
	}
	return 'Those values are not the ones this question asked for.';
}

export function compareResults(
	player: ResultTable,
	reference: ResultTable,
	orderMatters: boolean
): Grade {
	if (player.columns.length !== reference.columns.length) {
		return {
			ok: false,
			message: `Expected ${reference.columns.length} columns and got ${player.columns.length}.`
		};
	}
	if (player.values.length !== reference.values.length) {
		return {
			ok: false,
			message: `Expected ${reference.values.length} rows and got ${player.values.length}.`
		};
	}
	if (!orderMatters) {
		if (sameMultiset(player.values, reference.values)) return { ok: true };
		return {
			ok: false,
			message:
				columnProblem(player.values, reference.values) ??
				'The shape is right, but the values are not the ones this question asked for.'
		};
	}
	if (sameMultiset(player.values, reference.values)) {
		const ordered = player.values.every(
			(row, index) => rowKey(row) === rowKey(reference.values[index] ?? [])
		);
		if (ordered) return { ok: true };
		return {
			ok: false,
			message: 'The right rows are there, but not in the requested order.'
		};
	}
	return { ok: false, message: firstRowDiff(player.values, reference.values) };
}

function needsSemicolonTip(sql: string, raw: string): boolean {
	if (!/syntax error|incomplete input/i.test(raw)) return false;
	if (sql.includes(';')) return false;
	const heads = sql.match(/\b(select|with|insert|update|delete)\b/gi);
	return (heads?.length ?? 0) >= 2;
}

export function friendlySqlError(error: unknown, sql: string): string {
	const raw = error instanceof Error ? error.message : String(error);
	let message = raw;
	const missingColumn = raw.match(/no such column:\s*(\S+)/i);
	if (/no such table/i.test(raw)) {
		message = 'That table is not in this case. The schema lists the real table names.';
	} else if (missingColumn) {
		message = `There is no column named ${missingColumn[1].replace(/[.:]/g, '')}. The schema lists the columns on each table.`;
	} else if (/no such column/i.test(raw)) {
		message = 'One of those columns is not on that table. The schema lists the real columns.';
	} else if (/ambiguous column/i.test(raw)) {
		message =
			'That column name is on more than one table in this query. Prefix it with the table name.';
	} else if (/syntax error|incomplete input/i.test(raw)) {
		message = 'SQLite could not read that. Check commas, quotes, and parentheses.';
	}
	if (needsSemicolonTip(sql, raw)) {
		message +=
			' A single statement does not need a semicolon. If a second statement is starting, put a semicolon between them.';
	}
	return message;
}
