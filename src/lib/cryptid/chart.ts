import type { ChartChoice, ChartRow } from './types';

const monthLabels = [
	'Jan',
	'Feb',
	'Mar',
	'Apr',
	'May',
	'Jun',
	'Jul',
	'Aug',
	'Sep',
	'Oct',
	'Nov',
	'Dec'
];

function monthTick(value: unknown): string {
	const number = Number(value);
	if (Number.isInteger(number) && number >= 1 && number <= 12) return monthLabels[number - 1];
	return String(value ?? '');
}

function numericStrings(rows: ChartRow[], field: string): boolean {
	return (
		rows.length > 0 &&
		rows.some((row) => typeof row[field] === 'string') &&
		rows.every((row) => {
			const value = row[field];
			return (
				typeof value === 'number' || value === null || /^-?\d+(\.\d+)?$/.test(String(value).trim())
			);
		})
	);
}

export async function drawChart(
	host: HTMLElement,
	rows: ChartRow[],
	choice: ChartChoice
): Promise<void> {
	const Plot = await import('@observablehq/plot');
	const sorted = [...rows].sort((left, right) => {
		const a = String(left[choice.x] ?? '');
		const b = String(right[choice.x] ?? '');
		if (a === b) return 0;
		return a < b ? -1 : 1;
	});
	const series = choice.series || undefined;
	const mark =
		choice.mark === 'line'
			? Plot.lineY(sorted, { x: choice.x, y: choice.y, stroke: series, marker: 'circle' })
			: choice.mark === 'bar'
				? Plot.barY(sorted, { x: choice.x, y: choice.y, fill: series })
				: Plot.dot(sorted, { x: choice.x, y: choice.y, stroke: series });
	const xIsMonth = choice.x === 'month';
	const xIsNumeric = numericStrings(sorted, choice.x);
	const width = Math.max(host.clientWidth, 280);
	const tiltLabels = !xIsMonth && !xIsNumeric && width < 640;
	const node = Plot.plot({
		marks: [mark],
		x: xIsMonth
			? { label: 'Month', type: 'point', tickFormat: monthTick }
			: xIsNumeric
				? { label: choice.x, type: 'point' }
				: { label: tiltLabels ? null : choice.x, tickRotate: tiltLabels ? -90 : 0 },
		y: numericStrings(sorted, choice.y)
			? { label: choice.y, grid: true, type: 'point' }
			: { label: choice.y, grid: true },
		color: series ? { legend: true, type: 'ordinal' } : undefined,
		marginLeft: 52,
		marginBottom: tiltLabels ? 128 : 48,
		width,
		height: tiltLabels ? 440 : 320
	});
	node.classList.add('cdb-plot');
	host.replaceChildren(node);
}
