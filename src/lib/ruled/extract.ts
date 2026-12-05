import type { Box, HLine, VLine } from "./types";

const DRAW = {
  moveTo: 0,
  lineTo: 1,
  curveTo: 2,
  quadraticCurveTo: 3,
  closePath: 4,
};

type Matrix = [number, number, number, number, number, number];

type GState = {
  ctm: Matrix;
  lineWidth: number;
  fill: [number, number, number];
  stroke: [number, number, number];
};

type Point = { x: number; y: number };

export type OpsTable = Record<string, number>;

export function extractVectors(
  fnArray: number[],
  argsArray: unknown[],
  ops: OpsTable,
): { hLines: HLine[]; vLines: VLine[]; boxes: Box[]; circles: Box[] } {
  const hLines: HLine[] = [];
  const vLines: VLine[] = [];
  const boxes: Box[] = [];
  const circles: Box[] = [];
  const stack: GState[] = [];
  let state: GState = {
    ctm: [1, 0, 0, 1, 0, 0],
    lineWidth: 1,
    fill: [0, 0, 0],
    stroke: [0, 0, 0],
  };

  const paintOps = new Set(
    [ops.stroke, ops.closeStroke, ops.fill, ops.eoFill, ops.fillStroke, ops.eoFillStroke, ops.closeFillStroke, ops.closeEOFillStroke].filter(
      (value) => typeof value === "number",
    ),
  );

  for (let index = 0; index < fnArray.length; index++) {
    const fn = fnArray[index];
    const args = Array.isArray(argsArray[index]) ? (argsArray[index] as unknown[]) : [];
    if (fn === ops.save) {
      stack.push(cloneState(state));
      continue;
    }
    if (fn === ops.restore) {
      state = stack.pop() ?? state;
      continue;
    }
    if (fn === ops.transform && args.length >= 6) {
      state.ctm = multiply(state.ctm, args.slice(0, 6).map(Number) as Matrix);
      continue;
    }
    if (fn === ops.setLineWidth && args.length >= 1) {
      state.lineWidth = Number(args[0]) || state.lineWidth;
      continue;
    }
    if (fn === ops.setStrokeRGBColor && args.length >= 3) {
      state.stroke = [scaleColor(args[0]), scaleColor(args[1]), scaleColor(args[2])];
      continue;
    }
    if (fn === ops.setFillRGBColor && args.length >= 3) {
      state.fill = [scaleColor(args[0]), scaleColor(args[1]), scaleColor(args[2])];
      continue;
    }
    if (fn === ops.setStrokeGray && args.length >= 1) {
      const gray = scaleColor(args[0]);
      state.stroke = [gray, gray, gray];
      continue;
    }
    if (fn === ops.setFillGray && args.length >= 1) {
      const gray = scaleColor(args[0]);
      state.fill = [gray, gray, gray];
      continue;
    }
    if (fn === ops.constructPath && paintOps.has(Number(args[0]))) {
      const op = Number(args[0]);
      const stroking = op === ops.stroke || op === ops.closeStroke || op === ops.fillStroke || op === ops.eoFillStroke || op === ops.closeFillStroke || op === ops.closeEOFillStroke;
      const filling = op === ops.fill || op === ops.eoFill || op === ops.fillStroke || op === ops.eoFillStroke || op === ops.closeFillStroke || op === ops.closeEOFillStroke;
      if (stroking && !filling && isLight(state.stroke)) continue;
      if (filling && !stroking && isLight(state.fill)) continue;
      if (stroking && filling && isLight(state.stroke) && isLight(state.fill)) continue;
      const numbers = pathNumbers(args[1]);
      if (!numbers.length) continue;
      collectPath(numbers, state, stroking, hLines, vLines, boxes, circles);
    }
  }

  return { hLines, vLines, boxes, circles };
}

function collectPath(
  data: number[],
  state: GState,
  stroking: boolean,
  hLines: HLine[],
  vLines: VLine[],
  boxes: Box[],
  circles: Box[],
) {
  let points: Point[] = [];
  let curves = 0;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  const consider = (x: number, y: number) => {
    minX = Math.min(minX, x);
    minY = Math.min(minY, y);
    maxX = Math.max(maxX, x);
    maxY = Math.max(maxY, y);
  };
  const flush = (closed: boolean) => {
    if (points.length >= 2) {
      classify(points, closed, curves, minX, minY, maxX, maxY, state, stroking, hLines, vLines, boxes, circles);
    }
    points = [];
    curves = 0;
    minX = Infinity;
    minY = Infinity;
    maxX = -Infinity;
    maxY = -Infinity;
  };

  for (let i = 0; i < data.length; ) {
    const op = data[i++];
    if (op === DRAW.moveTo) {
      if (points.length) flush(false);
      const point = apply(state.ctm, data[i++], data[i++]);
      points.push(point);
      consider(point.x, point.y);
    } else if (op === DRAW.lineTo) {
      const point = apply(state.ctm, data[i++], data[i++]);
      points.push(point);
      consider(point.x, point.y);
    } else if (op === DRAW.curveTo) {
      curves += 1;
      for (let n = 0; n < 3; n++) {
        const point = apply(state.ctm, data[i++], data[i++]);
        consider(point.x, point.y);
        if (n === 2) points.push(point);
      }
    } else if (op === DRAW.quadraticCurveTo) {
      curves += 1;
      for (let n = 0; n < 2; n++) {
        const point = apply(state.ctm, data[i++], data[i++]);
        consider(point.x, point.y);
        if (n === 1) points.push(point);
      }
    } else if (op === DRAW.closePath) {
      if (points.length && (points[0].x !== points[points.length - 1].x || points[0].y !== points[points.length - 1].y)) {
        points.push(points[0]);
      }
      flush(true);
    } else {
      break;
    }
  }
  if (points.length) {
    const first = points[0];
    const last = points[points.length - 1];
    const closed = Math.hypot(first.x - last.x, first.y - last.y) < 1.5;
    flush(closed);
  }
}

function classify(
  points: Point[],
  closed: boolean,
  curves: number,
  minX: number,
  minY: number,
  maxX: number,
  maxY: number,
  state: GState,
  stroking: boolean,
  hLines: HLine[],
  vLines: VLine[],
  boxes: Box[],
  circles: Box[],
) {
  const width = maxX - minX;
  const height = maxY - minY;
  if (closed && curves >= 2 && width >= 6 && width <= 24 && height >= 6 && height <= 24 && width / height > 0.7 && width / height < 1.4) {
    circles.push({ x: minX, y: minY, width, height });
    return;
  }
  const rect = closed ? axisRect(points) : null;
  if (rect) {
    boxes.push(rect);
    return;
  }
  const thickness = Math.max(0.4, state.lineWidth * scaleOf(state.ctm));
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1];
    const b = points[i];
    if (!stroking && Math.hypot(b.x - a.x, b.y - a.y) < 8) continue;
    if (Math.abs(a.y - b.y) <= 1.6 && Math.abs(a.x - b.x) >= 8) {
      hLines.push({
        x1: Math.min(a.x, b.x),
        x2: Math.max(a.x, b.x),
        y: (a.y + b.y) / 2,
        thickness,
      });
    } else if (Math.abs(a.x - b.x) <= 1.6 && Math.abs(a.y - b.y) >= 8) {
      vLines.push({
        y1: Math.min(a.y, b.y),
        y2: Math.max(a.y, b.y),
        x: (a.x + b.x) / 2,
        thickness,
      });
    }
  }
}

function axisRect(points: Point[]): Box | null {
  const unique: Point[] = [];
  for (const point of points) {
    const last = unique[unique.length - 1];
    if (last && Math.abs(last.x - point.x) < 0.8 && Math.abs(last.y - point.y) < 0.8) continue;
    unique.push(point);
  }
  if (unique.length >= 2) {
    const first = unique[0];
    const last = unique[unique.length - 1];
    if (Math.abs(first.x - last.x) < 0.8 && Math.abs(first.y - last.y) < 0.8) unique.pop();
  }
  if (unique.length !== 4) return null;
  for (let i = 0; i < 4; i++) {
    const a = unique[i];
    const b = unique[(i + 1) % 4];
    const dx = Math.abs(a.x - b.x);
    const dy = Math.abs(a.y - b.y);
    if (dx > 1.8 && dy > 1.8) return null;
    if (dx <= 1.8 && dy <= 1.8) return null;
  }
  const xs = unique.map((point) => point.x);
  const ys = unique.map((point) => point.y);
  const minX = Math.min(...xs);
  const minY = Math.min(...ys);
  return { x: minX, y: minY, width: Math.max(...xs) - minX, height: Math.max(...ys) - minY };
}

function pathNumbers(data: unknown): number[] {
  if (data == null) return [];
  if (Array.isArray(data)) {
    if (data.length === 0) return [];
    if (typeof data[0] === "number") return data.map(Number);
    return Array.from(data[0] as ArrayLike<number>, Number);
  }
  if (typeof data === "object" && data && "length" in data) {
    return Array.from(data as ArrayLike<number>, Number);
  }
  return [];
}

function apply(matrix: Matrix, x: number, y: number): Point {
  return {
    x: matrix[0] * x + matrix[2] * y + matrix[4],
    y: matrix[1] * x + matrix[3] * y + matrix[5],
  };
}

function multiply(m1: Matrix, m2: Matrix): Matrix {
  const [a1, b1, c1, d1, e1, f1] = m1;
  const [a2, b2, c2, d2, e2, f2] = m2;
  return [
    a1 * a2 + c1 * b2,
    b1 * a2 + d1 * b2,
    a1 * c2 + c1 * d2,
    b1 * c2 + d1 * d2,
    a1 * e2 + c1 * f2 + e1,
    b1 * e2 + d1 * f2 + f1,
  ];
}

function scaleOf(matrix: Matrix): number {
  const sx = Math.hypot(matrix[0], matrix[1]);
  const sy = Math.hypot(matrix[2], matrix[3]);
  return (sx + sy) / 2 || 1;
}

function scaleColor(value: unknown): number {
  const number = Number(value);
  if (!Number.isFinite(number)) return 0;
  return number > 1 ? number / 255 : number;
}

function isLight(color: [number, number, number]): boolean {
  return color[0] > 0.9 && color[1] > 0.9 && color[2] > 0.9;
}

function cloneState(state: GState): GState {
  return {
    ctm: [...state.ctm] as Matrix,
    lineWidth: state.lineWidth,
    fill: [...state.fill],
    stroke: [...state.stroke],
  };
}
