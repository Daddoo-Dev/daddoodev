import { levelById, levels } from './case-01';
import { noHintsStamp as stampFor } from './stamps';
import type { Progress, ThemeChoice } from './types';

const KEY = 'cdb-progress-v1';

const emptyProgress = (): Progress => ({
	solved: [],
	current: levels[0].id,
	theme: 'system',
	notesSeen: [],
	cheatOpen: true,
	clerkAsked: [],
	evidenceUsed: false,
	hintsTracked: true
});

function isTheme(value: unknown): value is ThemeChoice {
	return value === 'system' || value === 'light' || value === 'dark';
}

function earliestOpen(solved: string[]): string {
	const solvedSet = new Set(solved);
	for (const level of levels) {
		if (!solvedSet.has(level.id)) return level.id;
	}
	return levels[levels.length - 1].id;
}

function currentIsOpen(current: string, solved: string[]): boolean {
	const index = levels.findIndex((level) => level.id === current);
	if (index < 0) return false;
	return levels.slice(0, index).every((level) => solved.includes(level.id));
}

/** Hidden on older saves. Earned only when this run recorded hints and none were used. */
export function noHintsStamp(progress: Progress): 'hidden' | 'earned' | 'open' {
	return stampFor(
		progress,
		levels.map((level) => level.id)
	);
}

export function isUnlocked(id: string, solved: string[]): boolean {
	const index = levels.findIndex((level) => level.id === id);
	if (index <= 0) return true;
	return levels.slice(0, index).every((level) => solved.includes(level.id));
}

export function loadProgress(): Progress {
	try {
		const raw = localStorage.getItem(KEY);
		if (!raw) return emptyProgress();
		const data: unknown = JSON.parse(raw);
		if (!data || typeof data !== 'object') return emptyProgress();
		const record = data as {
			solved?: unknown;
			current?: unknown;
			theme?: unknown;
			notesSeen?: unknown;
			cheatOpen?: unknown;
			clerkAsked?: unknown;
			evidenceUsed?: unknown;
			hintsTracked?: unknown;
		};
		const known = new Set(levels.map((level) => level.id));
		const solved = Array.isArray(record.solved)
			? record.solved.filter((id): id is string => typeof id === 'string' && known.has(id))
			: [];
		const requested = typeof record.current === 'string' ? record.current : levels[0].id;
		const current = currentIsOpen(requested, solved)
			? levelById(requested).id
			: earliestOpen(solved);
		const theme = isTheme(record.theme) ? record.theme : 'system';
		const knownNotes = new Set(levels.map((level) => level.id));
		const notesSeen = Array.isArray(record.notesSeen)
			? record.notesSeen.filter((id): id is string => typeof id === 'string' && knownNotes.has(id))
			: [];
		const cheatOpen = record.cheatOpen === false ? false : true;
		const clerkAsked = Array.isArray(record.clerkAsked)
			? record.clerkAsked.filter((id): id is string => typeof id === 'string' && known.has(id))
			: [];
		const evidenceUsed = record.evidenceUsed === true;
		const hintsTracked = record.hintsTracked === true;
		return { solved, current, theme, notesSeen, cheatOpen, clerkAsked, evidenceUsed, hintsTracked };
	} catch {
		return emptyProgress();
	}
}

export function saveProgress(progress: Progress): void {
	try {
		localStorage.setItem(KEY, JSON.stringify(progress));
	} catch {
		// Private mode and blocked storage still let the case be played this session.
	}
}

export function clearProgress(theme: ThemeChoice): Progress {
	const next = { ...emptyProgress(), theme };
	saveProgress(next);
	return next;
}
