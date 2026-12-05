import type { Box, HLine, VLine } from "./types";

export function detectInkLines(
  gray: Uint8Array,
  width: number,
  height: number,
): { hLines: HLine[]; vLines: VLine[]; boxes: Box[]; circles: Box[] } {
  // Dark-paper / inverted screenshots: flip so ink stays the minority dark set.
  let sum = 0;
  for (let i = 0; i < gray.length; i++) sum += gray[i];
  const mean = sum / Math.max(1, gray.length);
  const pixels = mean < 110 ? invertGray(gray) : gray;
  const threshold = otsuThreshold(pixels);
  const ink = new Uint8Array(pixels.length);
  for (let i = 0; i < pixels.length; i++) ink[i] = pixels[i] <= threshold ? 1 : 0;

  const minH = Math.max(28, Math.round(width * 0.035));
  // Employment apps use single-row column dividers (~one field tall).
  const minV = Math.max(12, Math.round(height * 0.012));
  const rawH: HLine[] = [];
  const rawV: VLine[] = [];

  let y = 0;
  while (y < height) {
    const runs = runsAlong(ink, width, height, y, true, minH, 3);
    if (runs.length === 0) {
      y += 1;
      continue;
    }
    let band = 1;
    while (y + band < height && band < 14 && runsAlong(ink, width, height, y + band, true, minH, 3).length) {
      band += 1;
    }
    // Allow slightly thicker rules (anti-aliased / bold borders); reject filled bars.
    const longRun = runs.some((run) => run.b - run.a + 1 >= minH * 2);
    const maxBand = longRun ? 12 : 6;
    if (band <= maxBand) {
      for (const run of runs) {
        rawH.push({ x1: run.a, x2: run.b, y: y + band / 2, thickness: band });
      }
    }
    y += Math.max(1, band);
  }

  let x = 0;
  while (x < width) {
    const runs = runsAlong(ink, width, height, x, false, minV, 3);
    if (runs.length === 0) {
      x += 1;
      continue;
    }
    let band = 1;
    while (x + band < width && band < 14 && runsAlong(ink, width, height, x + band, false, minV, 3).length) {
      band += 1;
    }
    const longRun = runs.some((run) => run.b - run.a + 1 >= minV * 2);
    const maxBand = longRun ? 12 : 6;
    if (band <= maxBand) {
      for (const run of runs) {
        rawV.push({ y1: run.a, y2: run.b, x: x + band / 2, thickness: band });
      }
    }
    x += Math.max(1, band);
  }

  // Dense boxed forms: recover tall column rules from column ink peaks.
  rawV.push(...columnRulePeaks(ink, width, height, minV));

  const controls = findControls(ink, width, height);
  const smallSquares = findSmallSquares(ink, width, height);
  const boxes = dedupeBoxes([...controls.boxes, ...smallSquares]);
  return { hLines: rawH, vLines: rawV, boxes, circles: controls.circles };
}

/** Find strong vertical rules via column ink density in sliding bands (section-local dividers). */
function columnRulePeaks(ink: Uint8Array, width: number, height: number, minLen: number): VLine[] {
  const bandHeight = Math.max(80, Math.round(height * 0.12));
  const step = Math.max(40, Math.round(bandHeight * 0.45));
  const lines: VLine[] = [];
  const seen = new Set<string>();

  for (let y0 = 0; y0 < height; y0 += step) {
    const y1 = Math.min(height, y0 + bandHeight);
    const band = y1 - y0;
    if (band < minLen) continue;
    const col = new Float32Array(width);
    for (let y = y0; y < y1; y++) {
      const row = y * width;
      for (let x = 0; x < width; x++) if (ink[row + x]) col[x] += 1;
    }
    const peaks: number[] = [];
    for (let x = 1; x < width - 1; x++) {
      const density = col[x] / band;
      if (density < 0.4) continue;
      if (col[x] < col[x - 1] || col[x] < col[x + 1]) continue;
      const last = peaks[peaks.length - 1];
      if (last !== undefined && x - last < 5) {
        if (col[x] > col[last]) peaks[peaks.length - 1] = x;
        continue;
      }
      peaks.push(x);
    }
    for (const x of peaks) {
      const runs = runsAlong(ink, width, height, x, false, Math.max(12, Math.round(minLen * 0.6)), 4);
      for (const run of runs) {
        const len = run.b - run.a + 1;
        if (len < Math.max(14, Math.round(height * 0.02))) continue;
        if (run.b < y0 - 2 || run.a > y1 + 2) continue;
        const key = `${Math.round(x / 2) * 2}:${Math.round(run.a / 3) * 3}:${Math.round(run.b / 3) * 3}`;
        if (seen.has(key)) continue;
        seen.add(key);
        lines.push({ y1: run.a, y2: run.b, x, thickness: 2 });
      }
    }
  }
  return lines;
}

function invertGray(gray: Uint8Array): Uint8Array {
  const out = new Uint8Array(gray.length);
  for (let i = 0; i < gray.length; i++) out[i] = 255 - gray[i];
  return out;
}

export function otsuThreshold(gray: Uint8Array): number {
  const hist = new Uint32Array(256);
  for (let i = 0; i < gray.length; i++) hist[gray[i]]++;
  const total = gray.length;
  let sum = 0;
  for (let i = 0; i < 256; i++) sum += i * hist[i];
  let sumB = 0;
  let weightB = 0;
  let max = 0;
  let threshold = 128;
  for (let t = 0; t < 256; t++) {
    weightB += hist[t];
    if (!weightB) continue;
    const weightF = total - weightB;
    if (!weightF) break;
    sumB += t * hist[t];
    const meanB = sumB / weightB;
    const meanF = (sum - sumB) / weightF;
    const between = weightB * weightF * (meanB - meanF) ** 2;
    if (between > max) {
      max = between;
      threshold = t;
    }
  }
  return threshold;
}

function runsAlong(
  ink: Uint8Array,
  width: number,
  height: number,
  fixed: number,
  horizontal: boolean,
  minLen: number,
  gap: number,
): { a: number; b: number }[] {
  const limit = horizontal ? width : height;
  const runs: { a: number; b: number }[] = [];
  let start = -1;
  let last = -1;
  for (let i = 0; i < limit; i++) {
    const pixel = horizontal ? ink[fixed * width + i] : ink[i * width + fixed];
    if (pixel) {
      if (start < 0) start = i;
      last = i;
    } else if (start >= 0 && i - last > gap) {
      if (last - start + 1 >= minLen) runs.push({ a: start, b: last });
      start = -1;
    }
  }
  if (start >= 0 && last - start + 1 >= minLen) runs.push({ a: start, b: last });
  return runs;
}

function findControls(ink: Uint8Array, width: number, height: number): { boxes: Box[]; circles: Box[] } {
  const visited = new Uint8Array(width * height);
  const boxes: Box[] = [];
  const circles: Box[] = [];
  const queue = new Int32Array(Math.max(1024, Math.min(ink.length, 120_000)));

  for (let start = 0; start < ink.length; start++) {
    if (!ink[start] || visited[start]) continue;
    visited[start] = 1;
    let qHead = 0;
    let qTail = 1;
    queue[0] = start;
    let count = 0;
    let minX = width;
    let maxX = 0;
    let minY = height;
    let maxY = 0;
    let overflowed = false;

    while (qHead < qTail) {
      const index = queue[qHead++];
      const x = index % width;
      const y = (index - x) / width;
      count += 1;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (!dx && !dy) continue;
          const nx = x + dx;
          const ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
          const next = ny * width + nx;
          if (!ink[next] || visited[next]) continue;
          visited[next] = 1;
          if (qTail < queue.length) queue[qTail++] = next;
        }
      }
      if (qTail >= queue.length && qHead < qTail) {
        overflowed = true;
        break;
      }
    }
    if (overflowed) continue;

    const w = maxX - minX + 1;
    const h = maxY - minY + 1;
    // Include mid-size character/comb boxes (~DOB squares) as well as checkboxes.
    if (w < 6 || h < 6 || w > 56 || h > 56) continue;
    if (minX < 1 || minY < 1 || maxX >= width - 1 || maxY >= height - 1) continue;
    const aspect = w / h;
    if (aspect < 0.6 || aspect > 1.6) continue;
    const area = w * h;
    const fill = count / area;
    const side = Math.max(w, h);
    const smallControl = side <= 14;
    const largeControl = side >= 30;
    const fillMin = smallControl ? 0.03 : largeControl ? 0.05 : 0.08;
    const fillMax = largeControl ? 0.42 : 0.55;
    if (fill < fillMin || fill > fillMax) continue;

    const cornerRatio = cornerInkRatio(ink, width, minX, minY, w, h);
    const top = edgeInkRatio(ink, width, minX, maxX, minY, true);
    const bottom = edgeInkRatio(ink, width, minX, maxX, maxY, true);
    const left = edgeInkRatio(ink, width, minY, maxY, minX, false);
    const right = edgeInkRatio(ink, width, minY, maxY, maxX, false);
    const average = (top + bottom + left + right) / 4;
    const control = { x: minX, y: minY, width: w, height: h };
    if (cornerRatio < 0.22) {
      const strongSides = [top, bottom, left, right].filter((value) => value >= 0.28).length;
      if (average >= 0.38 && strongSides >= 2) circles.push(control);
      continue;
    }
    const edgeMin = smallControl ? 0.25 : 0.33;
    const avgMin = smallControl ? 0.35 : 0.45;
    if (top < edgeMin || bottom < edgeMin || left < edgeMin || right < edgeMin || average < avgMin) continue;
    boxes.push(control);
  }
  return { boxes: dedupeBoxes(boxes), circles: dedupeBoxes(circles) };
}

function findSmallSquares(ink: Uint8Array, width: number, height: number): Box[] {
  // Run-length square outlines for tiny checkboxes and mid-size comb/character boxes.
  const runs: { x1: number; x2: number; y: number }[] = [];
  for (let y = 0; y < height; y++) {
    for (const run of runsAlong(ink, width, height, y, true, 5, 1)) {
      const length = run.b - run.a + 1;
      if (length < 5 || length > 56) continue;
      runs.push({ x1: run.a, x2: run.b, y });
    }
    if (runs.length > 4000) break;
  }
  runs.sort((a, b) => a.y - b.y || a.x1 - b.x1);

  const boxes: Box[] = [];
  for (let i = 0; i < runs.length; i++) {
    const top = runs[i];
    const topLen = top.x2 - top.x1 + 1;
    for (let j = i + 1; j < runs.length; j++) {
      const bottom = runs[j];
      const dy = bottom.y - top.y;
      if (dy > 56) break;
      if (Math.abs(top.x1 - bottom.x1) > 2 || Math.abs(top.x2 - bottom.x2) > 2) continue;
      if (dy < 5) continue;
      const side = dy + 1;
      if (side < 5 || side > 56) continue;
      const aspect = topLen / side;
      if (aspect < 0.65 || aspect > 1.55) continue;
      const coverageLeft = coverageVertical(ink, width, top.x1, top.y, bottom.y);
      const coverageRight = coverageVertical(ink, width, top.x2, top.y, bottom.y);
      if (coverageLeft < 0.35 || coverageRight < 0.35) continue;
      const left = Math.min(top.x1, bottom.x1);
      const right = Math.max(top.x2, bottom.x2);
      boxes.push({ x: left, y: top.y, width: right - left + 1, height: dy + 1 });
    }
  }
  return boxes;
}

function coverageVertical(ink: Uint8Array, width: number, x: number, y1: number, y2: number): number {
  const from = Math.min(y1, y2);
  const to = Math.max(y1, y2);
  let touched = 0;
  const total = Math.max(1, to - from + 1);
  for (let y = from; y <= to; y++) {
    const x0 = Math.max(0, x - 1);
    const x1 = Math.min(width - 1, x + 1);
    let any = false;
    for (let xx = x0; xx <= x1; xx++) {
      if (ink[y * width + xx]) {
        any = true;
        break;
      }
    }
    if (any) touched++;
  }
  return touched / total;
}

function edgeInkRatio(ink: Uint8Array, width: number, start: number, end: number, fixed: number, horizontal: boolean): number {
  let touched = 0;
  let total = 0;
  const from = Math.min(start, end);
  const to = Math.max(start, end);
  for (let i = from; i <= to; i++) {
    total += 1;
    if (horizontal) {
      const here = fixed * width + i;
      if (ink[here] || ink[(fixed - 1) * width + i] || ink[(fixed + 1) * width + i]) touched += 1;
    } else {
      const here = i * width + fixed;
      if (ink[here] || ink[i * width + fixed - 1] || ink[i * width + fixed + 1]) touched += 1;
    }
  }
  return total ? touched / total : 0;
}

function cornerInkRatio(ink: Uint8Array, width: number, x: number, y: number, w: number, h: number): number {
  const pad = Math.max(2, Math.round(Math.min(w, h) * 0.2));
  const corners = [
    [x, y],
    [x + w - pad, y],
    [x, y + h - pad],
    [x + w - pad, y + h - pad],
  ] as const;
  let total = 0;
  let lit = 0;
  for (const [cx, cy] of corners) {
    for (let yy = cy; yy < cy + pad; yy++) {
      for (let xx = cx; xx < cx + pad; xx++) {
        total += 1;
        if (ink[yy * width + xx]) lit += 1;
      }
    }
  }
  return total ? lit / total : 1;
}

function dedupeBoxes(boxes: Box[]): Box[] {
  const kept: Box[] = [];
  for (const box of boxes) {
    if (kept.some((other) => Math.abs(other.x - box.x) < 4 && Math.abs(other.y - box.y) < 4)) continue;
    kept.push(box);
  }
  return kept;
}

export function flipLines(
  hLines: HLine[],
  vLines: VLine[],
  height: number,
): { hLines: HLine[]; vLines: VLine[] } {
  return {
    hLines: hLines.map((line) => ({ ...line, y: height - line.y })),
    vLines: vLines.map((line) => ({
      ...line,
      y1: height - line.y2,
      y2: height - line.y1,
    })),
  };
}

export function flipBoxes(boxes: Box[], height: number): Box[] {
  return boxes.map((box) => ({
    ...box,
    y: height - (box.y + box.height),
  }));
}
