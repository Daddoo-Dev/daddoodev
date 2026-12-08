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
	orderMatters: boolean,
	sql = ''
): Grade {
	if (player.columns.length !== reference.columns.length) {
		return {
			ok: false,
			message: `Expected ${reference.columns.length} columns and got ${player.columns.length}.`
		};
	}
	if (player.values.length !== reference.values.length) {
		if (player.values.length === 1 && reference.values.length > 1 && countedWithoutGroup(sql)) {
			return {
				ok: false,
				message:
					'One row usually means you counted everything at once. GROUP BY splits it into piles first.'
			};
		}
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
			message: 'Right rows, wrong order. Did you ORDER BY?'
		};
	}
	return { ok: false, message: firstRowDiff(player.values, reference.values) };
}

/** Same rows as the reference. The first row is fixed. Tied rows may swap. */
export function compareTop(player: ResultTable, reference: ResultTable, sql = ''): Grade {
	if (player.columns.length !== reference.columns.length) {
		return {
			ok: false,
			message: `Expected ${reference.columns.length} columns and got ${player.columns.length}.`
		};
	}
	if (player.values.length !== reference.values.length) {
		if (player.values.length === 1 && reference.values.length > 1 && countedWithoutGroup(sql)) {
			return {
				ok: false,
				message:
					'One row usually means you counted everything at once. GROUP BY splits it into piles first.'
			};
		}
		return {
			ok: false,
			message: `Expected ${reference.values.length} rows and got ${player.values.length}.`
		};
	}
	if (!sameMultiset(player.values, reference.values)) {
		return { ok: false, message: 'Those are not the five biggest counts.' };
	}
	if (rowKey(player.values[0] ?? []) !== rowKey(reference.values[0] ?? [])) {
		return {
			ok: false,
			message: 'The biggest count has to be the first row. Sort the counts from high to low.'
		};
	}
	for (let index = 1; index < player.values.length; index += 1) {
		const previous = Number(cellKey(player.values[index - 1]?.[1] ?? null));
		const current = Number(cellKey(player.values[index]?.[1] ?? null));
		if (!(previous >= current)) {
			return {
				ok: false,
				message: 'The biggest count has to be the first row. Sort the counts from high to low.'
			};
		}
	}
	return { ok: true };
}

export const HAVING_COACHING =
	"WHERE filters rows before they're grouped. You need to filter the groups.";

export function wantsHavingCard(message: string): boolean {
	return message.startsWith(HAVING_COACHING);
}

/** Drop strings and line comments so keyword checks do not match quoted text. */
export function sqlSkeleton(sql: string): string {
	let out = '';
	let quote: "'" | '"' | '`' | null = null;
	for (let index = 0; index < sql.length; index += 1) {
		const character = sql[index];
		if (quote) {
			out += ' ';
			if (character === quote) quote = null;
			continue;
		}
		if (character === '-' && sql[index + 1] === '-') {
			const newline = sql.indexOf('\n', index);
			index = newline === -1 ? sql.length : newline;
			out += ' ';
			continue;
		}
		if (character === "'" || character === '"' || character === '`') {
			quote = character;
			out += ' ';
			continue;
		}
		out += character;
	}
	return out;
}

function whereUsesAggregate(bare: string): boolean {
	const where = bare.match(/\bwhere\b([\s\S]*?)(\bgroup\b|\border\b|\bhaving\b|\blimit\b|$)/i);
	if (!where) return false;
	return /\b(count|sum|avg|min|max)\s*\(/i.test(where[1] ?? '');
}

function countedWithoutGroup(sql: string): boolean {
	const bare = sqlSkeleton(sql);
	return /\b(count|sum|avg)\s*\(/i.test(bare) && !/\bgroup\s+by\b/i.test(bare);
}

function clauseBeforeFrom(sql: string): string | null {
	const bare = sqlSkeleton(sql);
	const fromAt = bare.search(/\bfrom\b/i);
	const head = fromAt < 0 ? bare : bare.slice(0, fromAt);
	if (/\bwhere\b/i.test(head)) return 'WHERE';
	if (/\bgroup\s+by\b/i.test(head)) return 'GROUP BY';
	if (/\border\s+by\b/i.test(head)) return 'ORDER BY';
	return null;
}

function needsSemicolonTip(sql: string, raw: string): boolean {
	if (!/syntax error|incomplete input/i.test(raw)) return false;
	if (sql.includes(';')) return false;
	const heads = sql.match(/\b(select|with|insert|update|delete)\b/gi);
	return (heads?.length ?? 0) >= 2;
}

export function friendlySqlError(error: unknown, sql: string): string {
	const raw = error instanceof Error ? error.message : String(error);
	const bare = sqlSkeleton(sql);
	const early = clauseBeforeFrom(sql);
	if (early === 'WHERE') {
		return 'WHERE goes after FROM. Order is SELECT → FROM → WHERE → ORDER BY.';
	}
	if (early) {
		return `${early} goes after FROM. Order is SELECT → FROM → WHERE → GROUP BY → ORDER BY.`;
	}
	if (/,\s*from\b/i.test(bare)) {
		return 'There is a comma before FROM. The last column in SELECT does not get one.';
	}
	if (whereUsesAggregate(bare) && /aggregate/i.test(raw)) {
		return HAVING_COACHING;
	}
	let message = raw;
	const missingColumn = raw.match(/no such column:\s*(\S+)/i);
	const missingName = missingColumn?.[1]?.replace(/["`]/g, '').split('.').pop() ?? '';
	if (/no such table/i.test(raw)) {
		message = 'That table is not in this case. The schema lists the real table names.';
	} else if (/^(year|month)$/i.test(missingName) && /\bsightings\b/i.test(bare)) {
		const column = missingName.toLowerCase();
		message = `sightings has no ${column} column. The ${column} is inside reported_on. Check the Bureau Handbook.`;
	} else if (missingColumn) {
		message = `There is no column named ${missingName}. The schema lists the columns on each table.`;
	} else if (/no such column/i.test(raw)) {
		message = 'One of those columns is not on that table. The schema lists the real columns.';
	} else if (/ambiguous column/i.test(raw)) {
		message = 'Both tables have that column. Prefix it: sightings.id or witnesses.id.';
	} else if (/syntax error|incomplete input/i.test(raw)) {
		message = 'SQLite could not read that. Check commas, quotes, and parentheses.';
	}
	if (needsSemicolonTip(sql, raw)) {
		message +=
			' A single statement does not need a semicolon. If a second statement is starting, put a semicolon between them.';
	}
	return message;
}
