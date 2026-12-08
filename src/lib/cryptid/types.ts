export type SqlValue = string | number | null;

export type ResultTable = {
	columns: string[];
	values: SqlValue[][];
};

export type Grade = { ok: true } | { ok: false; message: string };

export type QueryDb = {
	exec: (sql: string) => { columns: string[]; values: (SqlValue | Uint8Array)[][] }[];
};

export type FieldExample = {
	sql: string;
};

export type FieldNoteItem = {
	name: string;
	text: string;
	examples: FieldExample[];
};

export type FieldNotes = {
	tools: string;
	order: string;
	items: FieldNoteItem[];
};

export type HintTiers = {
	nudge: string;
	pattern: string;
	skeleton: string;
};

export type SqlLevel = {
	id: string;
	kind: 'sql';
	title: string;
	brief: string;
	task: string;
	hints: HintTiers;
	notes: FieldNotes;
	why: string;
	starter: string;
	orderMatters: boolean;
	reference: string;
	/** Top-N grading: same rows, biggest count first, ties may swap. */
	grade?: 'top';
	/** Field Notebook card opened by the clerk's second favor. */
	cardId?: string;
};

export type ChartMark = 'line' | 'bar' | 'dot';

export type ChartChoice = {
	mark: ChartMark;
	x: string;
	y: string;
	series: string;
};

export type ChartAccept = {
	mark: ChartMark;
	x: string;
	y: string;
	series?: string;
};

export type ChartLevel = {
	id: string;
	kind: 'chart';
	title: string;
	brief: string;
	task: string;
	hints: HintTiers;
	notes: FieldNotes;
	why: string;
	query: string;
	fields: { name: string; label: string }[];
	accepted: ChartAccept[];
	fieldHint: string;
	wrongMark: Record<ChartMark, string>;
};

export type CasePin = {
	id: string;
	caseId: string;
	levelId: string;
	sql: string;
	columns: string[];
	values: SqlValue[][];
};

export type AccuseSlot = {
	id: string;
	label: string;
	choices: { id: string; label: string }[];
	correct: string;
	lines: Record<string, string>;
	fallback: string;
	pinHint: string;
	backedBy: (pins: CasePin[]) => boolean;
};

export type AccuseLevel = {
	id: string;
	kind: 'accuse';
	title: string;
	brief: string;
	task: string;
	why: string;
	closedLine: string;
	lesson: string;
	slots: AccuseSlot[];
};

export type Level = SqlLevel | ChartLevel | AccuseLevel;

export type ChartRow = Record<string, SqlValue>;

export type SchemaColumn = {
	name: string;
	type: string;
};

export type SchemaTable = {
	name: string;
	kind: 'table' | 'view';
	blurb: string;
	columns: SchemaColumn[];
	sample: ResultTable;
};

export type ThemeChoice = 'system' | 'light' | 'dark';

export type Progress = {
	solved: string[];
	current: string;
	theme: ThemeChoice;
	notesSeen: string[];
	cheatOpen: boolean;
	clerkAsked: string[];
	evidenceUsed: boolean;
	/** True only for a run that started with hint tracking, including Start over. */
	hintsTracked: boolean;
};

export type YetiMood = 'pleased' | 'confused' | 'unimpressed';
