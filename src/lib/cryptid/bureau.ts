import type { CasePin, ThemeChoice } from './types';

const KEY = 'cdb-bureau-v1';

export type BureauMeta = {
	pins: CasePin[];
	notebookSeen: string[];
	theme?: ThemeChoice;
};

function empty(): BureauMeta {
	return { pins: [], notebookSeen: [] };
}

export function loadBureau(): BureauMeta {
	try {
		const raw = localStorage.getItem(KEY);
		if (!raw) return empty();
		const data: unknown = JSON.parse(raw);
		if (!data || typeof data !== 'object') return empty();
		const record = data as {
			pins?: unknown;
			notebookSeen?: unknown;
			theme?: unknown;
		};
		const pins = Array.isArray(record.pins)
			? record.pins.filter((pin): pin is CasePin => {
					if (!pin || typeof pin !== 'object') return false;
					const row = pin as CasePin;
					return (
						typeof row.id === 'string' &&
						typeof row.caseId === 'string' &&
						Array.isArray(row.values)
					);
				})
			: [];
		const notebookSeen = Array.isArray(record.notebookSeen)
			? record.notebookSeen.filter((id): id is string => typeof id === 'string')
			: [];
		const theme =
			record.theme === 'system' || record.theme === 'light' || record.theme === 'dark'
				? record.theme
				: undefined;
		return { pins, notebookSeen, theme };
	} catch {
		return empty();
	}
}

export function saveBureau(meta: BureauMeta): void {
	try {
		localStorage.setItem(KEY, JSON.stringify(meta));
	} catch {
		// Private mode and blocked storage still let the case be played this session.
	}
}
