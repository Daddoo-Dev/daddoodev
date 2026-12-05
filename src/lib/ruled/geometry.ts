import type { Box, Draft, HLine, PageGeometry, TextRun, VLine } from "./types";

const BOX_CHARS = new Set([
  "☐",
  "□",
  "■",
  "❑",
  "▫",
  "▪",
  "○",
  "◯",
  "●",
  "◻",
  "◼",
  "⬜",
  "⬛",
  "✓",
  "✔",
  "✗",
  "✘",
]);

export function detectFromGeometry(page: number, geometry: PageGeometry): Draft[] {
  const texts = consumeSpecialText(page, geometry.texts);
  const drafts: Draft[] = [];
  drafts.push(...texts.glyphs);
  drafts.push(...texts.underscores);
  drafts.push(...circlesToDrafts(page, geometry.circles, texts.runs));
  drafts.push(...promoteCombBoxes(boxesToDrafts(page, geometry)));
  drafts.push(...inferMissingYesNoPeers(drafts));
  drafts.push(...gridToDrafts(page, geometry, texts.runs));
  const withRows = fillMissingGridRows(drafts, texts.runs);
  withRows.push(...linesToDrafts(page, geometry, texts.runs, withRows));
  return dedupe(filterWeakControls(withRows, texts.runs, geometry.height)).filter(
    (field) => field.width >= 5 && field.height >= 5 && field.x >= -4 && field.y >= -4,
  );
}

function consumeSpecialText(page: number, runs: TextRun[]): {
  runs: TextRun[];
  glyphs: Draft[];
  underscores: Draft[];
} {
  const kept: TextRun[] = [];
  const glyphs: Draft[] = [];
  const underscores: Draft[] = [];

  for (const run of runs) {
    const text = run.text ?? "";
    if (!text.trim()) continue;
    if (isCheckboxGlyph(run)) {
      const size = Math.max(10, Math.min(16, run.height || 12));
      glyphs.push({
        page,
        type: "checkbox",
        x: run.x,
        y: run.y,
        width: size,
        height: size,
        source: "glyph",
      });
      continue;
    }

    const parts = splitUnderscores(run);
    if (parts) {
      if (parts.label) kept.push(parts.label);
      underscores.push({
        page,
        type: "text",
        x: parts.field.x,
        y: parts.field.y,
        width: parts.field.width,
        height: Math.max(14, parts.field.height),
        source: "underscore",
      });
      continue;
    }
    kept.push(run);
  }

  return { runs: kept, glyphs, underscores };
}

function isCheckboxGlyph(run: TextRun): boolean {
  const text = run.text.trim();
  if (BOX_CHARS.has(text)) return true;
  const font = (run.fontName ?? "").toLowerCase();
  const symbol = /wingding|dingbat|webding|symbol/.test(font);
  return symbol && text.length === 1 && run.width < 18 && run.height < 20;
}

function splitUnderscores(run: TextRun): { label: TextRun | null; field: TextRun } | null {
  const match = /_{3,}/.exec(run.text);
  if (!match || match.index === undefined) return null;
  const charWidth = run.width / Math.max(1, run.text.length);
  const start = match.index;
  const end = start + match[0].length;
  const field: TextRun = {
    text: match[0],
    x: run.x + start * charWidth,
    y: run.y,
    width: Math.max(24, (end - start) * charWidth),
    height: run.height,
  };
  const labelText = `${run.text.slice(0, start)} ${run.text.slice(end)}`.replace(/\s+/g, " ").trim();
  const label = labelText
    ? {
        text: labelText,
        x: run.x,
        y: run.y,
        width: Math.max(4, start * charWidth),
        height: run.height,
        fontName: run.fontName,
      }
    : null;
  return { label, field };
}

function circlesToDrafts(page: number, circles: Box[], texts: TextRun[]): Draft[] {
  const remaining = circles
    .filter((circle) => {
      const side = Math.max(circle.width, circle.height);
      return side >= 9 && side <= 30 && !insideTextShape(circle, texts);
    })
    .map((circle) => ({ ...circle }));

  if (remaining.length === 0) return [];

  const spanX = Math.max(...remaining.map((c) => c.x + c.width)) - Math.min(...remaining.map((c) => c.x));
  const spanY = Math.max(...remaining.map((c) => c.y + c.height)) - Math.min(...remaining.map((c) => c.y));
  const horizontal = spanX >= spanY * 1.2;

  const axisTol = 18;
  const groups: Box[][] = [];

  const sorted = horizontal ? [...remaining].sort((a, b) => a.y - b.y || a.x - b.x) : [...remaining].sort((a, b) => a.x - b.x || a.y - b.y);
  for (const circle of sorted) {
    const key = horizontal ? circle.y + circle.height / 2 : circle.x + circle.width / 2;
    const best = groups.find((g) => {
      const ref = horizontal ? (g[0].y + g[0].height / 2) : (g[0].x + g[0].width / 2);
      return Math.abs(ref - key) <= axisTol;
    });
    if (best) best.push(circle);
    else groups.push([circle]);
  }

  const drafts: Draft[] = [];
  groups.forEach((group, groupIndex) => {
    if (group.length < 2) {
      const circle = group[0];
      drafts.push({
        page,
        type: "checkbox",
        x: circle.x,
        y: circle.y,
        width: circle.width,
        height: circle.height,
        source: "circle",
      });
      return;
    }

    const ordered = horizontal ? [...group].sort((a, b) => a.x - b.x) : [...group].sort((a, b) => b.y - a.y || a.x - b.x);
    ordered.forEach((circle, index) => {
      const option = optionFromNearbyText(circle, texts) ?? `Option ${index + 1}`;
      drafts.push({
        page,
        type: "radio",
        x: circle.x,
        y: circle.y,
        width: circle.width,
        height: circle.height,
        group: `__cluster${groupIndex}`,
        option,
        source: "circle",
      });
    });
  });

  return drafts;
}

function boxesToDrafts(page: number, geometry: PageGeometry): Draft[] {
  const drafts: Draft[] = [];
  for (const box of geometry.boxes) {
    if (box.width < 5 || box.height < 5) continue;
    if (box.width > geometry.width * 0.92 && box.height > geometry.height * 0.92) continue;
    if (isContainer(box, geometry)) continue;
    const flat = box.height <= 2.2 && box.width >= 28;
    const skinny = box.width <= 2.2 && box.height >= 28;
    if (flat) {
      geometry.hLines.push({
        x1: box.x,
        x2: box.x + box.width,
        y: box.y + box.height / 2,
        thickness: box.height,
      });
      continue;
    }
    if (skinny) {
      geometry.vLines.push({
        y1: box.y,
        y2: box.y + box.height,
        x: box.x + box.width / 2,
        thickness: box.width,
      });
      continue;
    }
    const side = Math.max(box.width, box.height);
    const aspect = box.width / box.height;
    if (side >= 5 && side <= 34 && aspect > 0.65 && aspect < 1.55 && !insideTextShape(box, geometry.texts)) {
      drafts.push({
        page,
        type: "checkbox",
        x: box.x,
        y: box.y,
        width: box.width,
        height: box.height,
        source: "box",
      });
      continue;
    }
    if (box.width < 36 || box.height < 10 || box.height > 200) continue;
    if (box.width > geometry.width * 0.94) continue;
    if (hasStrongTextInCell(box, textInside(box, geometry.texts))) continue;
    drafts.push({
      page,
      type: "text",
      x: box.x,
      y: box.y,
      width: box.width,
      height: box.height,
      multiline: box.height >= 32,
      source: "box",
    });
  }
  return drafts;
}

/** Character/comb boxes (e.g. MMDDYYYY) arrive as square checkbox candidates; promote long aligned runs to text. */
function promoteCombBoxes(drafts: Draft[]): Draft[] {
  const squares = drafts
    .filter((draft) => draft.source === "box" && draft.type === "checkbox")
    .sort((a, b) => a.y - b.y || a.x - b.x);
  if (squares.length < 6) return drafts;

  const used = new Set<Draft>();
  const promoted: Draft[] = [];
  const remaining = [...squares];
  while (remaining.length) {
    const seed = remaining.shift()!;
    if (used.has(seed)) continue;
    const seedCy = seed.y + seed.height / 2;
    const seedSide = Math.max(seed.width, seed.height);
    const group = [seed];
    for (let index = remaining.length - 1; index >= 0; index--) {
      const candidate = remaining[index];
      if (used.has(candidate)) continue;
      const cy = candidate.y + candidate.height / 2;
      const side = Math.max(candidate.width, candidate.height);
      if (Math.abs(cy - seedCy) > Math.max(6, seedSide * 0.35)) continue;
      if (Math.abs(side - seedSide) > Math.max(4, seedSide * 0.28)) continue;
      group.push(candidate);
      remaining.splice(index, 1);
    }
    group.sort((a, b) => a.x - b.x);
    const gaps: number[] = [];
    for (let index = 1; index < group.length; index++) {
      gaps.push(group[index].x - (group[index - 1].x + group[index - 1].width));
    }
    const tight = gaps.filter((gap) => gap >= -2 && gap <= Math.max(10, seedSide * 0.7));
    const isComb = group.length >= 6 && tight.length >= group.length - 2;
    if (!isComb) continue;
    for (const box of group) {
      used.add(box);
      promoted.push({
        ...box,
        type: "text",
        multiline: false,
      });
    }
  }

  if (!promoted.length) return drafts;
  const kept = drafts.filter((draft) => !used.has(draft));
  return [...kept, ...promoted];
}

function isContainer(box: Box, geometry: PageGeometry): boolean {
  const innerH = geometry.hLines.filter(
    (line) =>
      line.y > box.y + 4 &&
      line.y < box.y + box.height - 4 &&
      overlap(line.x1, line.x2, box.x, box.x + box.width) > box.width * 0.4,
  ).length;
  const innerV = geometry.vLines.filter(
    (line) =>
      line.x > box.x + 4 &&
      line.x < box.x + box.width - 4 &&
      overlap(line.y1, line.y2, box.y, box.y + box.height) > box.height * 0.4,
  ).length;
  return innerH >= 1 && innerV >= 1;
}

function gridToDrafts(page: number, geometry: PageGeometry, texts: TextRun[]): Draft[] {
  const hLines = mergeH(geometry.hLines).filter((line) => line.x2 - line.x1 > 20);
  const rawV = mergeV(geometry.vLines).filter((line) => line.y2 - line.y1 > 12);
  const inferredV = inferVerticalsFromHEnds(hLines);
  const vLines = mergeV([...rawV, ...inferredV]).filter((line) => line.y2 - line.y1 > 12);
  if (hLines.length < 2 || vLines.length < 2) return [];

  // Short ink from labels/comb boxes splits real tables; prefer spanning rules for rows.
  const longH = tableSpanningLines(hLines, geometry.width);
  const rowSource = longH.length >= 4 ? longH : hLines;
  const ys = densifyRows(cluster(rowSource.map((line) => line.y), 2.5).sort((a, b) => a - b));
  const rowHeights = ys.slice(1).map((value, index) => value - ys[index]).filter((value) => value >= 12 && value <= 48);
  const typicalRow = percentile(rowHeights, 0.5);
  const drafts: Draft[] = [];

  for (let row = 0; row < ys.length - 1; row++) {
    const y1 = ys[row];
    const y2 = ys[row + 1];
    const height = y2 - y1;
    // Allow taller multiline cells (comments boxes) while still rejecting page-scale frames.
    if (height < 12 || height > 96) continue;
    // Use all verticals for this band — employment grids use short row-local dividers.
    const coveringV = vLines.filter((line) => overlap(line.y1, line.y2, y1, y2) > height * 0.55);
    const xs = cluster(coveringV.map((line) => line.x), 2.5).sort((a, b) => a - b);
    if (xs.length < 2) continue;
    const colWidths = xs.slice(1).map((value, index) => value - xs[index]).filter((value) => value >= 18);
    const typicalCol = percentile(colWidths, 0.5);

    for (let column = 0; column < xs.length - 1; column++) {
      const x1 = xs[column];
      const x2 = xs[column + 1];
      const width = x2 - x1;
      if (width < 22 || width > geometry.width * 0.92) continue;
      const topCovered = edgeCovered(hLines, x1, x2, y1);
      const bottomCovered = edgeCovered(hLines, x1, x2, y2);
      if (!topCovered && !bottomCovered) continue;
      if ((!topCovered || !bottomCovered) && typicalRow > 0) {
        const nearTypical = height >= typicalRow * 0.62 && height <= typicalRow * 1.5;
        // Densified missing rules still yield real cells when enough columns are present.
        const multiCol = xs.length >= 4;
        const denseTable = xs.length >= 5 && ys.length >= 7;
        if (!(nearTypical && (multiCol || denseTable))) continue;
      }
      if (!edgeCoveredV(vLines, y1, y2, x1)) continue;
      if (!edgeCoveredV(vLines, y1, y2, x2)) continue;
      const box = { x: x1, y: y1, width, height };
      if (hasStrongTextInCell(box, textInside(box, texts))) continue;
      // Skip wide printed row-label columns and narrow school-level label columns.
      if (column === 0 && typicalCol > 0 && width > typicalCol * 1.7 && xs.length >= 5) continue;
      // School-level / row-label columns are the narrowest in dense tables.
      if (column === 0 && xs.length >= 5 && width <= percentile(colWidths, 0.35)) continue;
      // Keep full-width input rows (Position Applied for). Skip tiny frame slivers.
      if (xs.length === 2 && height < 16) continue;
      // Yes/No question cells: keep flanking text (To / Degree follow-ups), drop the checkbox bay.
      // Must run before the banner skip — Yes/No rows are often full-width.
      if (height < 42 && hasYesNoPairIn(box, geometry)) {
        drafts.push(...flankingTextFromYesNoCell(page, box, geometry, column, row));
        continue;
      }
      // Banner / section-title strips span nearly the full page width.
      // Multi-cell body rows (including "Position Applied for") are narrower segments.
      if (width > geometry.width * 0.85 && height <= 22) continue;
      // Skip printed header rows (section titles) after large vertical gaps.
      if (height <= 30 && isLikelyHeaderRow(ys, row, height, typicalRow || height)) {
        const headerish =
          texts.length === 0 ||
          texts.some((text) => {
            const cy = text.y + text.height / 2;
            return cy >= y1 && cy <= y2 && overlap(text.x, text.x + text.width, x1, x2) > Math.min(text.width, width) * 0.4;
          });
        if (headerish) continue;
      }
      // Company | From+To style: split the trailing date-pair cell when the divider is missing.
      // From+To together are ~170-210 wide; Apt/Phone-style cells are usually shorter.
      if (
        xs.length === 3 &&
        column === 1 &&
        height >= 16 &&
        height <= 36 &&
        width >= 170 &&
        width <= 220
      ) {
        const leadWidth = xs[1] - xs[0];
        if (leadWidth > width * 1.35) {
          const mid = (x1 + x2) / 2;
          drafts.push(
            {
              page,
              type: "text",
              x: x1 + 1,
              y: y1 + 1,
              width: Math.max(8, mid - x1 - 2),
              height: Math.max(8, height - 2),
              source: "grid",
              column,
              row,
              multiline: false,
            },
            {
              page,
              type: "text",
              x: mid + 1,
              y: y1 + 1,
              width: Math.max(8, x2 - mid - 2),
              height: Math.max(8, height - 2),
              source: "grid",
              column: column + 1,
              row,
              multiline: false,
            },
          );
          continue;
        }
      }
      const side = Math.max(width, height);
      const checkbox = side <= 18 && width / height > 0.75 && width / height < 1.35;
      drafts.push({
        page,
        type: checkbox ? "checkbox" : "text",
        x: x1 + 1,
        y: y1 + 1,
        width: Math.max(8, width - 2),
        height: Math.max(8, height - 2),
        source: "grid",
        column,
        row,
        multiline: height >= 32,
      });
    }
  }
  return drafts;
}

function linesToDrafts(page: number, geometry: PageGeometry, texts: TextRun[], existing: Draft[]): Draft[] {
  const drafts: Draft[] = [];
  for (const line of mergeH(geometry.hLines)) {
    const length = line.x2 - line.x1;
    if (length < 36) continue;
    if (length > geometry.width * 0.9) continue;
    // Short underline fragments are usually printed label ink, unless they sit on a shared field row.
    if (length < 100 && !hasLeftLabel(line, texts) && !sharesFieldRow(line, geometry.hLines)) continue;
    const blocked = existing.some((field) => {
      const fieldTop = field.y + field.height;
      const near = Math.abs(field.y - line.y) < 6 || Math.abs(fieldTop - line.y) < 6;
      return near && overlap(field.x, field.x + field.width, line.x1, line.x2) > length * 0.45;
    });
    if (blocked) continue;
    if (decoratedByText(line, texts)) continue;
    if (length > geometry.width * 0.78 && !hasLeftLabel(line, texts)) continue;
    if (crossedByGrid(line, geometry.vLines)) continue;
    // Ignore underline-like ink that sits inside an existing table footprint.
    if (insideGridFootprint(line, existing)) continue;
    drafts.push({
      page,
      type: "text",
      x: line.x1,
      y: line.y,
      width: length,
      height: 16,
      source: "line",
    });
  }
  return drafts;
}

function insideGridFootprint(line: HLine, existing: Draft[]): boolean {
  const grid = existing.filter((field) => field.source === "grid");
  if (grid.length < 4) return false;
  return grid.some((field) => {
    const pad = 4;
    return (
      line.y >= field.y - pad &&
      line.y <= field.y + field.height + pad &&
      overlap(line.x1, line.x2, field.x, field.x + field.width) > (line.x2 - line.x1) * 0.5
    );
  });
}

function sharesFieldRow(line: HLine, hLines: HLine[]): boolean {
  const length = line.x2 - line.x1;
  return hLines.some((other) => {
    if (other === line) return false;
    if (Math.abs(other.y - line.y) > 2.8) return false;
    const otherLen = other.x2 - other.x1;
    if (otherLen < 120) return false;
    const gap = Math.min(Math.abs(other.x1 - line.x2), Math.abs(line.x1 - other.x2));
    return gap < 90 && otherLen > length;
  });
}

function decoratedByText(line: HLine, texts: TextRun[]): boolean {
  const length = line.x2 - line.x1;
  let covered = 0;
  for (const text of texts) {
    if (Math.abs(text.y - line.y) > Math.max(4, text.height * 0.55)) continue;
    covered += overlap(text.x, text.x + text.width, line.x1, line.x2);
  }
  return covered > length * 0.62;
}

function crossedByGrid(line: HLine, vLines: VLine[]): boolean {
  let crossings = 0;
  for (const vertical of vLines) {
    const top = Math.max(vertical.y1, vertical.y2);
    const bottom = Math.min(vertical.y1, vertical.y2);
    if (bottom - 2 > line.y || top + 2 < line.y) continue;
    if (vertical.x < line.x1 - 2 || vertical.x > line.x2 + 2) continue;
    crossings += 1;
  }
  return crossings >= 2;
}

function hasLeftLabel(line: HLine, texts: TextRun[]): boolean {
  return texts.some((text) => {
    const gap = line.x1 - (text.x + text.width);
    return gap >= -4 && gap < 80 && Math.abs(text.y - line.y) < Math.max(8, text.height);
  });
}

function textInside(box: Box, texts: TextRun[]): TextRun[] {
  return texts.filter((text) => {
    const cx = text.x + text.width / 2;
    const cy = text.y + text.height * 0.3;
    return cx > box.x + 2 && cx < box.x + box.width - 2 && cy > box.y + 1 && cy < box.y + box.height - 1;
  });
}

function hasStrongTextInCell(box: Box, hits: TextRun[]): boolean {
  if (hits.length === 0) return false;
  const area = box.width * box.height;
  let coverage = 0;
  let strongRuns = 0;
  for (const text of hits) {
    const chars = text.text.replace(/\s/g, "").length;
    const textArea = Math.max(0, text.width) * Math.max(0, text.height);
    coverage += textArea;
    if (chars >= 3 && text.width >= 14) strongRuns += 1;
    if (chars >= 8 && text.width >= 24) strongRuns += 2;
  }
  if (strongRuns >= 2) return true;
  return coverage > area * 0.22;
}

function insideTextShape(box: Box, texts: TextRun[]): boolean {
  const centerX = box.x + box.width / 2;
  const centerY = box.y + box.height / 2;
  const area = box.width * box.height;
  return texts.some((text) => {
    const padX = Math.max(0.8, text.width * 0.02);
    const padY = Math.max(0.8, text.height * 0.08);
    const left = text.x - padX;
    const right = text.x + text.width + padX;
    const bottom = text.y - padY;
    const top = text.y + text.height + padY;
    if (centerX < left || centerX > right || centerY < bottom || centerY > top) return false;
    const overlapWidth = overlap(box.x, box.x + box.width, left, right);
    const overlapHeight = overlap(box.y, box.y + box.height, bottom, top);
    return overlapWidth * overlapHeight > area * 0.55;
  });
}

function filterWeakControls(drafts: Draft[], texts: TextRun[], pageHeight: number): Draft[] {
  return drafts.filter((draft) => {
    if ((draft.source !== "box" && draft.source !== "circle") || draft.type === "text") return true;
    const side = Math.max(draft.width, draft.height);
    if (hasNearbyLabel(draft, texts)) return true;
    // Oversized/tiny unlabeled "controls" are almost always glyph counters.
    if (side > 12 || side < 7) return false;
    // Title / header letter holes sit in the top band; footer ornaments at the bottom.
    if (pageHeight > 0 && draft.y + draft.height > pageHeight * 0.9) return false;
    if (pageHeight > 0 && draft.y < pageHeight * 0.06) return false;

    const centerX = draft.x + draft.width / 2;
    const centerY = draft.y + draft.height / 2;
    const aspect = draft.width / Math.max(1, draft.height);
    if (aspect < 0.8 || aspect > 1.25) return false;

    const isPlausibleControl = (other: Draft) => {
      if (other === draft) return false;
      if (other.source !== "box" && other.source !== "circle") return false;
      if (other.type === "text") return false;
      const otherSide = Math.max(other.width, other.height);
      if (otherSide < 7 || otherSide > 12) return false;
      const otherAspect = other.width / Math.max(1, other.height);
      if (otherAspect < 0.8 || otherAspect > 1.25) return false;
      if (Math.abs(otherSide - side) > Math.max(3.5, side * 0.4)) return false;
      return true;
    };

    // Letter counters (O/A/P/D holes) pack tightly; Yes/No pairs sit farther apart.
    const nearPack = drafts.filter((other) => {
      if (!isPlausibleControl(other)) return false;
      const dx = Math.abs(centerX - (other.x + other.width / 2));
      const dy = Math.abs(centerY - (other.y + other.height / 2));
      return dy < 16 && dx > 0 && dx < 22;
    }).length;
    if (nearPack >= 2) return false;

    const peers = drafts
      .filter((other) => {
        if (!isPlausibleControl(other)) return false;
        const otherCenterX = other.x + other.width / 2;
        const otherCenterY = other.y + other.height / 2;
        const dx = Math.abs(centerX - otherCenterX);
        const dy = Math.abs(centerY - otherCenterY);
        // Boxed 2x2 employment packs can sit ~15px off a perfect baseline.
        return dy < 18 && dx >= 24 && dx <= 88;
      })
      .map((other) => ({
        other,
        dx: Math.abs(centerX - (other.x + other.width / 2)),
        cx: other.x + other.width / 2,
      }))
      .sort((a, b) => a.dx - b.dx);

    // Lone horizontal twin (Yes/No can sit ~26–80px apart depending on labels).
    if (peers.length === 1) return true;

    // Prefer a tight twin when farther letter-hole noise also matches the wide band.
    const tight = peers.filter((peer) => peer.dx >= 24 && peer.dx <= 48);
    if (tight.length === 1) return true;

    // Mutual nearest neighbor: real pairs point at each other even with same-side noise.
    if (peers.length >= 1) {
      const closest = peers[0];
      const peerSide = Math.max(closest.other.width, closest.other.height);
      const peerCenterX = closest.cx;
      const peerCenterY = closest.other.y + closest.other.height / 2;
      const reciprocal = drafts
        .filter((other) => {
          if (other === closest.other) return false;
          if (other !== draft) {
            if (other.source !== "box" && other.source !== "circle") return false;
            if (other.type === "text") return false;
            const otherSide = Math.max(other.width, other.height);
            if (otherSide < 7 || otherSide > 12) return false;
            const otherAspect = other.width / Math.max(1, other.height);
            if (otherAspect < 0.8 || otherAspect > 1.25) return false;
            if (Math.abs(otherSide - peerSide) > Math.max(3.5, peerSide * 0.4)) return false;
          }
          const dx = Math.abs(peerCenterX - (other.x + other.width / 2));
          const dy = Math.abs(peerCenterY - (other.y + other.height / 2));
          return dy < 18 && dx >= 24 && dx <= 88;
        })
        .map((other) => ({
          other,
          dx: Math.abs(peerCenterX - (other.x + other.width / 2)),
        }))
        .sort((a, b) => a.dx - b.dx);
      const best = reciprocal[0]?.dx ?? Infinity;
      if (reciprocal.some((peer) => peer.other === draft && peer.dx <= best + 4)) return true;
    }

    // Middle of an evenly spaced short run (days / Regular-FT-Temp-PT).
    if (peers.length === 2 && side >= 7.5 && side <= 14) {
      const left = peers.filter((peer) => peer.cx < centerX);
      const right = peers.filter((peer) => peer.cx > centerX);
      if (left.length === 1 && right.length === 1) {
        const gapL = centerX - left[0].cx;
        const gapR = right[0].cx - centerX;
        if (Math.abs(gapL - gapR) <= 14) return true;
      }
    }

    // Endpoint of an evenly spaced pack of 3+: closest peer ~step, next ~2*step.
    if (peers.length >= 2 && tight.length >= 1) {
      const step = tight[0].dx;
      const second = peers.find((peer) => Math.abs(peer.dx - step * 2) <= 14);
      if (second) return true;
    }

    return false;
  });
}

function optionFromNearbyText(circle: Box, texts: TextRun[]): string | null {
  const cx = circle.x + circle.width / 2;
  const cy = circle.y + circle.height / 2;
  const candidates = texts.filter((text) => {
    const tx = text.x + text.width / 2;
    const ty = text.y + text.height / 2;
    if (Math.abs(ty - cy) > Math.max(10, text.height * 0.9)) return false;
    const gapX = tx - cx;
    if (Math.abs(gapX) > 140) return false;
    return true;
  });
  if (candidates.length === 0) return null;
  candidates.sort((a, b) => {
    const ax = (a.x + a.width / 2) - cx;
    const bx = (b.x + b.width / 2) - cx;
    const ay = Math.abs((a.y + a.height / 2) - cy);
    const by = Math.abs((b.y + b.height / 2) - cy);
    // Prefer text to the right first; then closest.
    const aRight = ax >= 0 ? 0 : 1;
    const bRight = bx >= 0 ? 0 : 1;
    return aRight - bRight || ay - by || Math.abs(ax) - Math.abs(bx);
  });
  const raw = candidates[0].text.trim();
  if (!raw) return null;
  return raw.replace(/^[^A-Za-z0-9]+|[^A-Za-z0-9]+$/g, "") || null;
}

function hasNearbyLabel(draft: Draft, texts: TextRun[]): boolean {
  const left = draft.x;
  const right = draft.x + draft.width;
  const cy = draft.y + draft.height / 2;
  return texts.some((text) => {
    const textRight = text.x + text.width;
    const textCy = text.y + text.height / 2;
    const sameRow = Math.abs(textCy - cy) < Math.max(20, text.height * 1.3);
    if (!sameRow) return false;
    const leftGap = left - textRight;
    const rightGap = text.x - right;
    return (leftGap >= -4 && leftGap < 130) || (rightGap >= -4 && rightGap < 120);
  });
}

function yesNoControlsIn(box: Box, geometry: PageGeometry): { x: number; y: number; width: number; height: number; side: number }[] {
  const controls: { x: number; y: number; width: number; height: number; side: number }[] = [];
  for (const control of [...geometry.boxes, ...geometry.circles]) {
    const side = Math.max(control.width, control.height);
    // Real Yes/No boxes are ~8px; letter counters in labels are usually tinier.
    if (side < 7 || side > 12) continue;
    const aspect = control.width / Math.max(1, control.height);
    if (aspect < 0.8 || aspect > 1.25) continue;
    const cx = control.x + control.width / 2;
    const cy = control.y + control.height / 2;
    if (cx > box.x + 2 && cx < box.x + box.width - 2 && cy > box.y + 1 && cy < box.y + box.height - 1) {
      controls.push({ ...control, side });
    }
  }
  return controls;
}

function hasYesNoPairIn(box: Box, geometry: PageGeometry): boolean {
  const controls = yesNoControlsIn(box, geometry);
  for (let i = 0; i < controls.length; i++) {
    const a = controls[i];
    const acx = a.x + a.width / 2;
    const acy = a.y + a.height / 2;
    for (let j = i + 1; j < controls.length; j++) {
      const b = controls[j];
      if (Math.abs(a.side - b.side) > 2.5) continue;
      const dx = Math.abs(acx - (b.x + b.width / 2));
      const dy = Math.abs(acy - (b.y + b.height / 2));
      if (dy < 8 && dx >= 24 && dx <= 70) return true;
    }
  }
  return false;
}

/**
 * Education/table Y/N columns often lose the N square to broken ink.
 * Complete regularly spaced vertical runs using that run's own twin gap.
 */
function inferMissingYesNoPeers(drafts: Draft[]): Draft[] {
  const checks = drafts.filter((draft) => draft.type === "checkbox" && (draft.source === "box" || draft.source === "circle"));
  if (checks.length < 4) return [];

  // Cluster into vertical stacks by center x, then keep only regularly spaced rows.
  const stacks: Draft[][] = [];
  const sorted = [...checks].sort((a, b) => a.x - b.x || b.y - a.y);
  for (const check of sorted) {
    const cx = check.x + check.width / 2;
    const side = Math.max(check.width, check.height);
    const stack = stacks.find((group) => {
      const ref = group[0];
      const rcx = ref.x + ref.width / 2;
      const rside = Math.max(ref.width, ref.height);
      return Math.abs(cx - rcx) < 8 && Math.abs(side - rside) < 2.5;
    });
    if (stack) stack.push(check);
    else stacks.push([check]);
  }

  const additions: Draft[] = [];
  for (const stack of stacks) {
    if (stack.length < 2) continue;
    const ordered = [...stack].sort((a, b) => b.y - a.y);
    // Split into regularly spaced vertical runs so unrelated sections that share an
    // x (e.g. days "No" above education "Yes") cannot invent phantom twins.
    const runs: Draft[][] = [];
    let start = 0;
    while (start < ordered.length - 1) {
      let end = start + 1;
      const pitch = ordered[start].y - ordered[end].y;
      // Keep only body-row pitches; section gaps (~80+) must not glue unrelated stacks.
      if (pitch < 14 || pitch > 55) {
        start += 1;
        continue;
      }
      while (end + 1 < ordered.length) {
        const gap = ordered[end].y - ordered[end + 1].y;
        if (Math.abs(gap - pitch) > Math.max(12, pitch * 0.45)) break;
        end += 1;
      }
      if (end - start + 1 >= 2) runs.push(ordered.slice(start, end + 1));
      start = Math.max(start + 1, end);
    }

    for (const coherent of runs) {
      const gaps: number[] = [];
      for (const check of coherent) {
        for (const other of checks) {
          if (other === check) continue;
          const dx = other.x + other.width / 2 - (check.x + check.width / 2);
          const dy = Math.abs(other.y + other.height / 2 - (check.y + check.height / 2));
          if (dy < 18 && dx >= 24 && dx <= 50) gaps.push(dx);
        }
      }
      if (gaps.length < 1) continue;
      const typicalDx = percentile(gaps, 0.5);
      if (typicalDx < 24 || typicalDx > 50) continue;

      const missing = coherent.filter((check) => {
        return !checks.some((other) => {
          if (other === check) return false;
          const dx = other.x + other.width / 2 - (check.x + check.width / 2);
          const dy = Math.abs(other.y + other.height / 2 - (check.y + check.height / 2));
          return dy < 18 && dx >= 24 && dx <= 88;
        });
      });
      if (missing.length < 1) continue;
      if (coherent.length === 2 && missing.length !== 1) continue;
      if (coherent.length >= 3 && missing.length < 2) continue;

      for (const check of missing) {
        const targetX = check.x + typicalDx;
        const collision = checks.some(
          (other) => Math.abs(other.x - targetX) < 8 && Math.abs(other.y - check.y) < 8,
        );
        if (collision) continue;
        // Also skip if another addition already targets this slot.
        if (additions.some((other) => Math.abs(other.x - targetX) < 8 && Math.abs(other.y - check.y) < 8)) continue;
        additions.push({
          page: check.page,
          type: "checkbox",
          x: targetX,
          y: check.y,
          width: check.width,
          height: check.height,
          source: check.source,
        });
      }
    }
  }
  return additions;
}

/** When Yes/No sits inside a wider cell, keep text entry to the left and/or right of the pair. */
function flankingTextFromYesNoCell(
  page: number,
  box: Box,
  geometry: PageGeometry,
  column: number,
  row: number,
): Draft[] {
  const controls = yesNoControlsIn(box, geometry);
  if (controls.length < 2) return [];
  let pairLeft = Infinity;
  let pairRight = -Infinity;
  for (let i = 0; i < controls.length; i++) {
    const a = controls[i];
    for (let j = i + 1; j < controls.length; j++) {
      const b = controls[j];
      if (Math.abs(a.side - b.side) > 2.5) continue;
      const dx = Math.abs(a.x + a.width / 2 - (b.x + b.width / 2));
      const dy = Math.abs(a.y + a.height / 2 - (b.y + b.height / 2));
      if (dy >= 8 || dx < 32 || dx > 70) continue;
      pairLeft = Math.min(pairLeft, a.x, b.x);
      pairRight = Math.max(pairRight, a.x + a.width, b.x + b.width);
    }
  }
  if (!Number.isFinite(pairLeft) || pairRight < pairLeft) return [];

  const drafts: Draft[] = [];
  // Prefer right-side follow-ups ("If yes, when/explain", Degree). Left bays are usually
  // From/To (or question text) already captured by neighboring grid columns.
  const leftWidth = pairLeft - box.x - 6;
  if (leftWidth >= 210) {
    drafts.push({
      page,
      type: "text",
      x: box.x + 1,
      y: box.y + 1,
      width: leftWidth,
      height: Math.max(8, box.height - 2),
      source: "grid",
      column,
      row,
      multiline: false,
    });
  }
  const rightX = pairRight + 6;
  const rightWidth = box.x + box.width - rightX - 1;
  if (rightWidth >= 40) {
    drafts.push({
      page,
      type: "text",
      x: rightX,
      y: box.y + 1,
      width: rightWidth,
      height: Math.max(8, box.height - 2),
      source: "grid",
      column,
      row,
      multiline: false,
    });
  }
  return drafts;
}


function edgeCovered(lines: HLine[], x1: number, x2: number, y: number): boolean {
  const width = x2 - x1;
  let covered = 0;
  for (const line of lines) {
    if (Math.abs(line.y - y) > 2.5) continue;
    covered += overlap(line.x1, line.x2, x1, x2);
  }
  return covered > width * 0.55;
}

function edgeCoveredV(lines: VLine[], y1: number, y2: number, x: number): boolean {
  const height = y2 - y1;
  let covered = 0;
  for (const line of lines) {
    if (Math.abs(line.x - x) > 2.5) continue;
    covered += overlap(line.y1, line.y2, y1, y2);
  }
  return covered > height * 0.55;
}

export function mergeH(lines: HLine[]): HLine[] {
  const sorted = lines
    .filter((line) => line.x2 - line.x1 > 4)
    .map((line) => ({ ...line, x1: Math.min(line.x1, line.x2), x2: Math.max(line.x1, line.x2) }))
    .sort((a, b) => a.y - b.y || a.x1 - b.x1);
  const merged: HLine[] = [];
  for (const line of sorted) {
    const last = merged[merged.length - 1];
    if (
      last &&
      Math.abs(last.y - line.y) <= 2.4 &&
      line.x1 - last.x2 < 14 &&
      line.x1 <= last.x2 + 14
    ) {
      last.x2 = Math.max(last.x2, line.x2);
      last.y = (last.y + line.y) / 2;
      last.thickness = Math.max(last.thickness, line.thickness);
      continue;
    }
    merged.push({ ...line });
  }
  return merged;
}

export function mergeV(lines: VLine[]): VLine[] {
  const sorted = lines
    .filter((line) => line.y2 - line.y1 > 4)
    .map((line) => ({ ...line, y1: Math.min(line.y1, line.y2), y2: Math.max(line.y1, line.y2) }))
    .sort((a, b) => a.x - b.x || a.y1 - b.y1);
  const merged: VLine[] = [];
  for (const line of sorted) {
    const last = merged[merged.length - 1];
    if (last && Math.abs(last.x - line.x) <= 2.4) {
      const overlapped = overlap(last.y1, last.y2, line.y1, line.y2);
      const gap = line.y1 - last.y2;
      // Join overlapping or slightly-broken fragments, but never weld endpoint-touching table sections.
      const join = overlapped > 2 || (gap > 0 && gap < 2.5);
      if (join) {
        last.y2 = Math.max(last.y2, line.y2);
        last.y1 = Math.min(last.y1, line.y1);
        last.x = (last.x + line.x) / 2;
        last.thickness = Math.max(last.thickness, line.thickness);
        continue;
      }
    }
    merged.push({ ...line });
  }
  return merged;
}

function cluster(values: number[], tolerance: number): number[] {
  const sorted = [...values].sort((a, b) => a - b);
  const groups: number[][] = [];
  for (const value of sorted) {
    const group = groups[groups.length - 1];
    if (!group || Math.abs(group[group.length - 1] - value) > tolerance) groups.push([value]);
    else group.push(value);
  }
  return groups.map((group) => group.reduce((sum, value) => sum + value, 0) / group.length);
}

function tableSpanningLines(hLines: HLine[], pageWidth: number): HLine[] {
  if (!hLines.length) return [];
  const lengths = hLines.map((line) => line.x2 - line.x1).sort((a, b) => a - b);
  const longest = lengths[lengths.length - 1] ?? 0;
  if (longest < pageWidth * 0.35) return [];
  const minLen = Math.max(pageWidth * 0.35, longest * 0.72);
  return hLines.filter((line) => line.x2 - line.x1 >= minLen);
}

/** Tables sometimes omit a drawn right/left rule; recover it from shared H-line endpoints. */
function inferVerticalsFromHEnds(hLines: HLine[]): VLine[] {
  const long = hLines.filter((line) => line.x2 - line.x1 > 80);
  if (long.length < 2) return [];
  const ends: { x: number; y: number }[] = [];
  for (const line of long) {
    ends.push({ x: line.x1, y: line.y }, { x: line.x2, y: line.y });
  }
  // Internal column joins: short H segments that stop mid-row also mark dividers.
  for (const line of hLines) {
    const len = line.x2 - line.x1;
    if (len < 36 || len > 80) continue;
    ends.push({ x: line.x1, y: line.y }, { x: line.x2, y: line.y });
  }
  const xs = cluster(ends.map((end) => end.x), 2.8);
  const verticals: VLine[] = [];
  for (const x of xs) {
    const hits = [...new Set(
      ends.filter((end) => Math.abs(end.x - x) <= 2.8).map((end) => +end.y.toFixed(1)),
    )].sort((a, b) => a - b);
    if (hits.length < 2) continue;
    // Only bridge contiguous table bands; never span the whole page through section gaps.
    const gaps = hits.slice(1).map((value, index) => value - hits[index]).filter((gap) => gap >= 10 && gap <= 40);
    const typical = percentile(gaps, 0.5) || 18;
    let start = hits[0];
    for (let index = 1; index < hits.length; index++) {
      const prev = hits[index - 1];
      const current = hits[index];
      const gap = current - prev;
      if (gap > Math.min(36, typical * 1.7)) {
        if (prev - start >= 16) verticals.push({ x, y1: start, y2: prev, thickness: 1 });
        start = current;
      }
    }
    const last = hits[hits.length - 1];
    if (last - start >= 16) verticals.push({ x, y1: start, y2: last, thickness: 1 });
  }
  return verticals;
}

function columnSpanningLines(vLines: VLine[], pageHeight: number): VLine[] {
  if (!vLines.length) return [];
  const lengths = vLines.map((line) => line.y2 - line.y1).sort((a, b) => a - b);
  const longest = lengths[lengths.length - 1] ?? 0;
  // Comb/character boxes leave short vertical stubs; keep lines that span real table bodies.
  if (longest < 36) return vLines.filter((line) => line.y2 - line.y1 >= 28);
  const minLen = Math.max(36, Math.min(pageHeight * 0.05, longest * 0.45));
  const filtered = vLines.filter((line) => line.y2 - line.y1 >= minLen);
  return filtered.length >= 2 ? filtered : vLines;
}

function isLikelyHeaderRow(ys: number[], row: number, height: number, typicalRow: number): boolean {
  if (row <= 0) return true;
  const prevGap = ys[row] - ys[row - 1];
  return prevGap > Math.max(height, typicalRow) * 1.35;
}

function densifyRows(ys: number[]): number[] {
  if (ys.length < 4) return ys;
  const gaps = ys.slice(1).map((value, index) => value - ys[index]).filter((value) => value >= 12 && value <= 48);
  const typical = percentile(gaps, 0.5);
  if (!typical) return ys;
  const expanded: number[] = [ys[0]];
  for (let index = 0; index < ys.length - 1; index++) {
    const current = ys[index];
    const next = ys[index + 1];
    const gap = next - current;
    // Keep inserts inside a uniform table body; skip section-header gaps (~2+ row heights).
    if (gap > typical * 1.65 && gap < typical * 2.05) {
      const inserts = Math.max(1, Math.round(gap / typical) - 1);
      for (let step = 1; step <= inserts; step++) expanded.push(current + (gap * step) / (inserts + 1));
    }
    expanded.push(next);
  }
  return cluster(expanded, 1.6).sort((a, b) => a - b);
}

function percentile(values: number[], p: number): number {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const index = Math.min(sorted.length - 1, Math.max(0, Math.round((sorted.length - 1) * p)));
  return sorted[index];
}

function fillMissingGridRows(drafts: Draft[], texts: TextRun[]): Draft[] {
  const grid = drafts.filter((field) => field.source === "grid" && field.type === "text" && field.column !== undefined);
  if (grid.length < 12) return drafts;
  const byColumn = new Map<number, Draft[]>();
  for (const field of grid) {
    const column = field.column as number;
    if (column === 0) continue;
    const list = byColumn.get(column) ?? [];
    list.push(field);
    byColumn.set(column, list);
  }
  const activeColumns = [...byColumn.entries()]
    .filter(([, fields]) => fields.length >= 6)
    .sort((a, b) => b[1].length - a[1].length)
    .slice(0, 4)
    .map(([column]) => column)
    .sort((a, b) => a - b);
  if (activeColumns.length < 3) return drafts;

  const byRow = new Map<number, Draft[]>();
  for (const field of grid) {
    const row = field.row as number;
    const list = byRow.get(row) ?? [];
    list.push(field);
    byRow.set(row, list);
  }
  const rows = [...byRow.entries()]
    .map(([row, fields]) => ({
      row,
      fields,
      y: percentile(fields.map((item) => item.y), 0.5),
      height: percentile(fields.map((item) => item.height), 0.5),
      columns: new Set(fields.map((item) => item.column as number)),
    }))
    .sort((a, b) => a.y - b.y);
  const fullRows = rows.filter((row) => activeColumns.every((column) => row.columns.has(column)));
  if (fullRows.length < 3) return drafts;
  const typicalHeight = percentile(fullRows.map((row) => row.height).filter((value) => value >= 10 && value <= 42), 0.5);
  if (!typicalHeight) return drafts;

  const additions: Draft[] = [];
  for (let index = 0; index < fullRows.length - 1; index++) {
    const current = fullRows[index];
    const next = fullRows[index + 1];
    const gap = next.y - current.y;
    // Only bridge a single missing body row inside a section, never section headers.
    if (gap <= typicalHeight * 1.75 || gap >= typicalHeight * 2.55) continue;
    const missing = 1;
    for (let step = 1; step <= missing; step++) {
      const t = step / (missing + 1);
      const y = current.y + gap * t;
      for (const column of activeColumns) {
        const left = current.fields.find((field) => field.column === column);
        const right = next.fields.find((field) => field.column === column);
        if (!left || !right) continue;
        const x = left.x + (right.x - left.x) * t;
        const width = left.width + (right.width - left.width) * t;
        const candidate = { x, y, width, height: typicalHeight };
        if (hasStrongTextInCell(candidate, textInside(candidate, texts))) continue;
        const overlapsExisting = drafts.some((field) => intersectionRatio({ ...left, x, y, width, height: typicalHeight }, field) > 0.4);
        if (overlapsExisting) continue;
        additions.push({
          page: left.page,
          type: "text",
          x,
          y,
          width,
          height: typicalHeight,
          source: "grid",
          column,
          row: current.row + step,
          multiline: false,
        });
      }
    }
  }
  if (!additions.length) return drafts;
  return [...drafts, ...additions];
}

function overlap(a1: number, a2: number, b1: number, b2: number): number {
  return Math.max(0, Math.min(a2, b2) - Math.max(a1, b1));
}

const SOURCE_RANK: Record<Draft["source"], number> = {
  widget: 0,
  glyph: 1,
  circle: 2,
  // Prefer real table cells over tiny box/circle false positives that sit inside them.
  grid: 3,
  box: 4,
  underscore: 5,
  line: 6,
};

function dedupe(drafts: Draft[]): Draft[] {
  const ordered = [...drafts].sort((a, b) => {
    const rank = SOURCE_RANK[a.source] - SOURCE_RANK[b.source];
    if (rank !== 0) return rank;
    // When ranks tie, keep the larger field (cells over speck controls).
    return b.width * b.height - a.width * a.height;
  });
  const kept: Draft[] = [];
  for (const draft of ordered) {
    const collision = kept.some((other) => intersectionRatio(draft, other) > 0.45);
    if (!collision) kept.push(draft);
  }
  return kept;
}

function intersectionRatio(a: Draft, b: Draft): number {
  if (a.page !== b.page) return 0;
  const width = overlap(a.x, a.x + a.width, b.x, b.x + b.width);
  const height = overlap(a.y, a.y + a.height, b.y, b.y + b.height);
  const area = width * height;
  const areaA = a.width * a.height;
  const areaB = b.width * b.height;
  const minArea = Math.min(areaA, areaB);
  const maxArea = Math.max(areaA, areaB);
  if (minArea <= 0) return 0;
  // A checkbox inside a table cell overlaps 100% of the checkbox — that must not
  // suppress either field. Only treat size-similar overlaps as collisions.
  if (minArea / maxArea < 0.22) return area / maxArea;
  return area / minArea;
}
