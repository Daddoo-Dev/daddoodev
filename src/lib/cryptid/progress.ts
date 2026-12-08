import { levels } from './case-01';
import { noHintsStamp as stampFor } from './stamps';
import type { Progress, ThemeChoice } from './types';

const KEY = 'cdb-progress-v1';

type LevelList = { id: string }[];

function blank(levelList: LevelList): Progress {
	return {
		solved: [],
		current: levelList[0].id,
		theme: 'system',
		notesSeen: [],
		cheatOpen: true,
		clerkAsked: [],
		evidenceUsed: false,
		hintsTracked: true
	};
}

function isTheme(value: unknown): value is ThemeChoice {
	return value === 'system' || value === 'light' || value === 'dark';
}

function earliestOpen(solved: string[], levelList: LevelList): string {
	const solvedSet = new Set(solved);
	for (const level of levelList) {
		if (!solvedSet.has(level.id)) return level.id;
	}
	return levelList[levelList.length - 1].id;
}

function currentIsOpen(current: string, solved: string[], levelList: LevelList): boolean {
	const index = levelList.findIndex((level) => level.id === current);
	if (index < 0) return false;
	return levelList.slice(0, index).every((level) => solved.includes(level.id));
}

/** Hidden on older saves. Earned only when this run recorded hints and none were used. */
export function noHintsStamp(
	progress: Progress,
	levelList: LevelList = levels
): 'hidden' | 'earned' | 'open' {
	return stampFor(
		progress,
		levelList.map((level) => level.id)
	);
}

export function isUnlocked(id: string, solved: string[], levelList: LevelList = levels): boolean {
	const index = levelList.findIndex((level) => level.id === id);
	if (index < 0) return false;
	if (index === 0) return true;
	return levelList.slice(0, index).every((level) => solved.includes(level.id));
}

export function loadProgress(storageKey = KEY, levelList: LevelList = levels): Progress {
	try {
		const raw = localStorage.getItem(storageKey);
		if (!raw) return blank(levelList);
		const data: unknown = JSON.parse(raw);
		if (!data || typeof data !== 'object') return blank(levelList);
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
		const known = new Set(levelList.map((level) => level.id));
		const solved = Array.isArray(record.solved)
			? record.solved.filter((id): id is string => typeof id === 'string' && known.has(id))
			: [];
		const requested = typeof record.current === 'string' ? record.current : levelList[0].id;
		const current = currentIsOpen(requested, solved, levelList)
			? requested
			: earliestOpen(solved, levelList);
		const theme = isTheme(record.theme) ? record.theme : 'system';
		const notesSeen = Array.isArray(record.notesSeen)
			? record.notesSeen.filter((id): id is string => typeof id === 'string' && known.has(id))
			: [];
		const cheatOpen = record.cheatOpen === false ? false : true;
		const clerkAsked = Array.isArray(record.clerkAsked)
			? record.clerkAsked.filter((id): id is string => typeof id === 'string' && known.has(id))
			: [];
		const evidenceUsed = record.evidenceUsed === true;
		const hintsTracked = record.hintsTracked === true;
		return { solved, current, theme, notesSeen, cheatOpen, clerkAsked, evidenceUsed, hintsTracked };
	} catch {
		return blank(levelList);
	}
}

export function saveProgress(progress: Progress, storageKey = KEY): void {
	try {
		localStorage.setItem(storageKey, JSON.stringify(progress));
	} catch {
		// Private mode and blocked storage still let the case be played this session.
	}
}

export function clearProgress(
	theme: ThemeChoice,
	storageKey = KEY,
	levelList: LevelList = levels
): Progress {
	const next = { ...blank(levelList), theme };
	saveProgress(next, storageKey);
	return next;
}
