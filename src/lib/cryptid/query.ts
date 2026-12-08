import { friendlySqlError } from './gradeSql.ts';
import type { QueryDb, ResultTable, SqlValue } from './types';

export type QueryOutcome = { table: ResultTable; error: null } | { table: null; error: string };

function stripLeadingComments(sql: string): string {
	let rest = sql.trim();
	while (rest.startsWith('--') || rest.startsWith('/*')) {
		if (rest.startsWith('--')) {
			const newline = rest.indexOf('\n');
			rest = (newline === -1 ? '' : rest.slice(newline + 1)).trim();
			continue;
		}
		const end = rest.indexOf('*/');
		if (end === -1) break;
		rest = rest.slice(end + 2).trim();
	}
	return rest;
}

export function splitStatements(sql: string): string[] {
	const parts: string[] = [];
	let current = '';
	let quote: "'" | '"' | null = null;
	for (let index = 0; index < sql.length; index += 1) {
		const character = sql[index];
		if (quote) {
			current += character;
			if (character === quote) {
				if (sql[index + 1] === quote) {
					current += sql[index + 1];
					index += 1;
				} else {
					quote = null;
				}
			}
			continue;
		}
		if (character === "'" || character === '"') {
			quote = character;
			current += character;
			continue;
		}
		if (character === ';') {
			if (current.trim()) parts.push(current.trim());
			current = '';
			continue;
		}
		current += character;
	}
	if (current.trim()) parts.push(current.trim());
	return parts;
}

function normalizeValue(value: SqlValue | Uint8Array): SqlValue {
	if (value === null) return null;
	if (typeof value === 'number') return value;
	if (typeof value === 'string') return value;
	if (value instanceof Uint8Array) return null;
	return null;
}

export function executeSelect(db: QueryDb, sql: string): QueryOutcome {
	const trimmed = sql.trim();
	if (!trimmed) return { table: null, error: 'Write a query first.' };
	const statements = splitStatements(trimmed);
	if (statements.length !== 1) {
		return {
			table: null,
			error:
				'Run one statement at a time. If two statements are stacked, put a semicolon between them and send only the one that answers the question.'
		};
	}
	const body = stripLeadingComments(statements[0]);
	if (!/^(select|with)\b/i.test(body)) {
		return {
			table: null,
			error: 'This desk only runs a SELECT. The case file stays as the clerk left it.'
		};
	}
	try {
		const result = db.exec(statements[0]);
		const table = result[0];
		if (!table) {
			return { table: null, error: 'That ran, but it did not return a table.' };
		}
		return {
			table: {
				columns: table.columns,
				values: table.values.map((row) => row.map(normalizeValue))
			},
			error: null
		};
	} catch (error) {
		return { table: null, error: friendlySqlError(error, trimmed) };
	}
}
