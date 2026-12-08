import type { ClauseCard } from './clauses';
import { clauses } from './clauses';
import { caseIntro, caseTitle, levels as case1Levels } from './case-01';
import {
	blurbs as case2Blurbs,
	caseIntro as case2Intro,
	caseTitle as case2Title,
	clauses as case2Clauses,
	levels as case2Levels
} from './case-02';
import { notebookCards, type NotebookCard } from './notebook';
import { isUnlocked, loadProgress } from './progress';
import type { Level } from './types';

export type Desk = {
	id: string;
	title: string;
	intro: string;
	sqlFile: string;
	storageKey: string;
	levels: Level[];
	clauses: ClauseCard[];
	blurbs: Record<string, string>;
};

export type BureauCase = {
	id: string;
	number: number;
	title: string;
	blurb: string;
	playable: boolean;
	unlocksAfter: string | null;
	storageKey: string;
	levelIds: string[];
};

export const desks: Record<string, Desk> = {
	'case-01': {
		id: 'case-01',
		title: caseTitle,
		intro: caseIntro,
		sqlFile: '/cryptid/case-01.sql',
		storageKey: 'cdb-progress-v1',
		levels: case1Levels,
		clauses,
		blurbs: {}
	},
	'case-02': {
		id: 'case-02',
		title: case2Title,
		intro: case2Intro,
		sqlFile: '/cryptid/case-02.sql',
		storageKey: 'cdb-progress-case-02',
		levels: case2Levels,
		clauses: case2Clauses,
		blurbs: case2Blurbs
	}
};

/** Board folders. Locked rows stay classified, including cases that are not built yet. */
export const bureauCases: BureauCase[] = [
	{
		id: 'case-01',
		number: 1,
		title: caseTitle,
		blurb: 'Sightings look like they fell off a cliff. The file says otherwise.',
		playable: true,
		unlocksAfter: null,
		storageKey: 'cdb-progress-v1',
		levelIds: case1Levels.map((level) => level.id)
	},
	{
		id: 'case-02',
		number: 2,
		title: case2Title,
		blurb: 'Willow Creek used to be quiet. Now the inbox is full of Bigfoot reports.',
		playable: true,
		unlocksAfter: 'case-01',
		storageKey: 'cdb-progress-case-02',
		levelIds: case2Levels.map((level) => level.id)
	},
	{
		id: 'case-03',
		number: 3,
		title: 'The Mothman Files Are a Mess',
		blurb: 'DISTINCT, NULL, and names that were typed in a hurry.',
		playable: false,
		unlocksAfter: 'case-02',
		storageKey: 'cdb-progress-case-03',
		levelIds: []
	},
	{
		id: 'case-04',
		number: 4,
		title: "Nessie's Tourist Season",
		blurb: 'Months, a line chart, and a crowd that is not the monster.',
		playable: false,
		unlocksAfter: 'case-03',
		storageKey: 'cdb-progress-case-04',
		levelIds: []
	}
];

export const ranks = [
	{ title: 'Trainee', minClosed: 0 },
	{ title: 'Field Analyst', minClosed: 2 },
	{ title: 'Senior Analyst', minClosed: 3 },
	{ title: 'Chief Cryptid Analyst', minClosed: 4 }
];

export function rankTitle(closedCount: number): string {
	let title = ranks[0].title;
	for (const rank of ranks) {
		if (closedCount >= rank.minClosed) title = rank.title;
	}
	return title;
}

export function closedCaseIds(): string[] {
	return bureauCases
		.filter((item) => {
			if (!item.playable || item.levelIds.length === 0) return false;
			const progress = loadProgress(
				item.storageKey,
				item.levelIds.map((id) => ({ id }))
			);
			return item.levelIds.every((id) => progress.solved.includes(id));
		})
		.map((item) => item.id);
}

export function caseUnlocked(item: BureauCase, closed: string[]): boolean {
	if (!item.unlocksAfter) return true;
	return closed.includes(item.unlocksAfter);
}

export function unlockedCards(): NotebookCard[] {
	const open = new Set<string>();
	for (const item of bureauCases) {
		if (!item.playable || item.levelIds.length === 0) continue;
		const list = item.levelIds.map((id) => ({ id }));
		const progress = loadProgress(item.storageKey, list);
		for (const levelId of item.levelIds) {
			if (isUnlocked(levelId, progress.solved, list)) open.add(`${item.id}:${levelId}`);
		}
	}
	return notebookCards.filter((card) =>
		card.unlocksWhen.some((rule) => open.has(`${rule.caseId}:${rule.levelId}`))
	);
}
