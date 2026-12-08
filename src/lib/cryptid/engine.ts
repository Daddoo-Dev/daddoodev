import type { Database } from 'sql.js';

let database: Database | null = null;
let loadedFile = '';
let ticket = 0;

async function openDatabase(sqlFile: string): Promise<Database> {
	const sqlModule = await import('sql.js');
	const initSqlJs = sqlModule.default;
	const SQL = await initSqlJs({
		locateFile: (file) => `/cryptid/${file}`
	});
	const response = await fetch(sqlFile);
	if (!response.ok) {
		throw new Error('The case file did not load.');
	}
	const script = await response.text();
	const db = new SQL.Database();
	db.exec(script);
	return db;
}

export function openCase(sqlFile = '/cryptid/case-01.sql'): Promise<void> {
	if (database && loadedFile === sqlFile) return Promise.resolve();
	const mine = ++ticket;
	return openDatabase(sqlFile)
		.then((db) => {
			if (mine !== ticket) {
				db.close();
				return;
			}
			if (database) database.close();
			database = db;
			loadedFile = sqlFile;
		})
		.catch((error) => {
			if (mine === ticket) loadedFile = '';
			throw error;
		});
}

export function getDatabase(): Database {
	if (!database) throw new Error('The case is not open yet.');
	return database;
}
