import type { ChartChoice, ChartLevel, Grade } from './types';

export function gradeChart(choice: ChartChoice, level: ChartLevel): Grade {
	if (!choice.x || !choice.y) {
		return {
			ok: false,
			message: 'Choose a field for the horizontal axis and a field for the height.'
		};
	}
	const matched = level.accepted.some(
		(answer) =>
			answer.mark === choice.mark &&
			answer.x === choice.x &&
			answer.y === choice.y &&
			(answer.series ?? '') === choice.series
	);
	if (matched) return { ok: true };
	const fieldsMatch = level.accepted.some(
		(answer) =>
			answer.x === choice.x && answer.y === choice.y && (answer.series ?? '') === choice.series
	);
	if (fieldsMatch) {
		const markNote = level.wrongMark[choice.mark];
		if (markNote) return { ok: false, message: markNote };
	}
	const markOk = level.accepted.some((answer) => answer.mark === choice.mark);
	if (!markOk) {
		const markNote = level.wrongMark[choice.mark];
		if (markNote) return { ok: false, message: markNote };
		return { ok: false, message: 'That chart type does not answer this question.' };
	}
	return { ok: false, message: level.fieldHint };
}
