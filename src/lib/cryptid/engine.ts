import type { Database } from 'sql.js';

let database: Database | null = null;
let opening: Promise<void> | null = null;

async function openDatabase(): Promise<void> {
	const sqlModule = await import('sql.js');
	const initSqlJs = sqlModule.default;
	const SQL = await initSqlJs({
		locateFile: (file) => `/cryptid/${file}`
	});
	const response = await fetch('/cryptid/case-01.sql');
	if (!response.ok) {
		throw new Error('The case file did not load.');
	}
	const script = await response.text();
	const db = new SQL.Database();
	db.exec(script);
	database = db;
}

export function openCase(): Promise<void> {
	if (database) return Promise.resolve();
	if (!opening) {
		opening = openDatabase().catch((error) => {
			opening = null;
			throw error;
		});
	}
	return opening;
}

export function getDatabase(): Database {
	if (!database) throw new Error('The case is not open yet.');
	return database;
}
