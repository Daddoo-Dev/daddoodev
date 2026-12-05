import type { Draft, Field, FieldType, TextRun } from "./types";
import { emptyField } from "./types";

const FALLBACK: Record<FieldType, string> = {
  text: "Text",
  checkbox: "Check Box",
  radio: "Radio",
  dropdown: "Dropdown",
  signature: "Signature",
};

const SIGNATURE = /\b(signature|sign here|signed by)\b/i;

export function nameDrafts(drafts: Draft[], texts: TextRun[], used = new Set<string>()): Field[] {
  const blocks = mergeRuns(texts);
  const claims = claimLabels(drafts, blocks);
  const named = drafts.map((draft) => ({ ...draft }));

  for (const claim of claims) {
    const draft = named[claim.field];
    if (draft.name) continue;
    const label = cleanLabel(blocks[claim.block].text, draft.type === "checkbox" || draft.type === "radio");
    if (!label) continue;
    if (claim.kind === "right" && (draft.type === "checkbox" || draft.type === "radio")) {
      draft.option = label;
      continue;
    }
    draft.name = label;
  }

  applyQuestions(named, blocks);
  propagateGridNames(named);

  for (const draft of named) {
    if (draft.type !== "radio") continue;
    if (!draft.group || draft.group.startsWith("__cluster")) draft.group = draft.name || "Choices";
    if (!draft.option) draft.option = "Option";
    draft.name = draft.group;
  }

  for (const draft of named) {
    if (draft.name && SIGNATURE.test(draft.name) && draft.type === "text" && draft.height <= 28) {
      draft.type = "signature";
    }
  }

  const readingOrder = named
    .map((draft, index) => ({ draft, index }))
    .sort((a, b) => a.draft.page - b.draft.page || b.draft.y - a.draft.y || a.draft.x - b.draft.x);

  const counters: Record<FieldType, number> = {
    text: 0,
    checkbox: 0,
    radio: 0,
    dropdown: 0,
    signature: 0,
  };

  const radioNames = new Map<string, string>();
  for (const { draft } of readingOrder) {
    if (draft.type === "radio") {
      const key = `${draft.page}:${draft.group || draft.name || "Choices"}`;
      let groupName = radioNames.get(key);
      if (!groupName) {
        groupName = uniqueName(draft.group || draft.name || "Choices", used, true);
        radioNames.set(key, groupName);
      }
      draft.group = groupName;
      draft.name = groupName;
      const option = cleanLabel(draft.option || "Option", true) || "Option";
      draft.option = uniqueOption(option, named, draft);
      continue;
    }
    if (!draft.name) {
      counters[draft.type] += 1;
      draft.name = `${FALLBACK[draft.type]}${counters[draft.type]}`;
    }
    draft.name = uniqueName(draft.name, used, false);
  }

  return readingOrder.map(({ draft }, position) =>
    emptyField({
      id: `f${position + 1}`,
      page: draft.page,
      type: draft.type,
      name: draft.name || `${FALLBACK[draft.type]}`,
      option: draft.option ?? "",
      group: draft.type === "radio" ? draft.group || draft.name || "" : "",
      x: round(draft.x),
      y: round(draft.y),
      width: round(draft.width),
      height: round(draft.height),
      required: Boolean(draft.required),
      multiline: Boolean(draft.multiline) || (draft.type === "text" && draft.height >= 32),
      options: draft.options ? [...draft.options] : [],
    }),
  );
}

function uniqueOption(option: string, drafts: Draft[], current: Draft): string {
  const siblings = drafts.filter(
    (draft) => draft !== current && draft.type === "radio" && draft.group === current.group,
  );
  if (!siblings.some((draft) => draft.option === option)) return option;
  let n = 2;
  while (siblings.some((draft) => draft.option === `${option} ${n}`)) n += 1;
  return `${option} ${n}`;
}

type Block = TextRun;

function mergeRuns(runs: TextRun[]): Block[] {
  const sorted = runs
    .filter((run) => run.text.trim())
    .map((run) => ({ ...run, text: run.text.replace(/\s+/g, " ").trim() }))
    .sort((a, b) => b.y - a.y || a.x - b.x);
  const lines: Block[] = [];
  for (const run of sorted) {
    const line = lines.find(
      (item) => Math.abs(item.y - run.y) <= Math.max(2.5, Math.min(item.height, run.height) * 0.45),
    );
    if (!line) {
      lines.push({ ...run });
      continue;
    }
    const gap = run.x - (line.x + line.width);
    if (run.x >= line.x && gap < Math.max(10, line.height * 0.8)) {
      const right = Math.max(line.x + line.width, run.x + run.width);
      line.text = `${line.text} ${run.text}`.replace(/\s+/g, " ").trim();
      line.width = right - line.x;
      line.height = Math.max(line.height, run.height);
    } else if (run.x + run.width < line.x) {
      lines.push({ ...run });
    } else {
      lines.push({ ...run });
    }
  }
  return lines;
}

type Claim = { block: number; field: number; score: number; kind: "left" | "above" | "right" };

function claimLabels(drafts: Draft[], blocks: Block[]): Claim[] {
  const claims: Claim[] = [];
  drafts.forEach((draft, field) => {
    if (draft.name || draft.source === "widget") return;
    blocks.forEach((block, blockIndex) => {
      const left = leftScore(block, draft);
      if (left !== null) claims.push({ block: blockIndex, field, score: left, kind: "left" });
      const above = aboveScore(block, draft);
      if (above !== null) claims.push({ block: blockIndex, field, score: above, kind: "above" });
      if (draft.type === "checkbox" || draft.type === "radio") {
        const right = rightScore(block, draft);
        if (right !== null) claims.push({ block: blockIndex, field, score: right, kind: "right" });
      }
    });
  });
  claims.sort((a, b) => a.score - b.score);
  const usedBlocks = new Set<number>();
  const usedFields = new Set<string>();
  const chosen: Claim[] = [];
  for (const claim of claims) {
    const key = `${claim.field}:${claim.kind === "right" ? "right" : "name"}`;
    if (usedBlocks.has(claim.block) || usedFields.has(key)) continue;
    usedBlocks.add(claim.block);
    usedFields.add(key);
    chosen.push(claim);
  }
  return chosen;
}

function leftScore(block: Block, draft: Draft): number | null {
  const gap = draft.x - (block.x + block.width);
  if (gap < -3 || gap > 130) return null;
  const overlap = verticalOverlap(block, draft);
  if (overlap < Math.min(block.height, draft.height) * 0.25) return null;
  return gap + Math.abs(block.y - draft.y) * 0.35;
}

function aboveScore(block: Block, draft: Draft): number | null {
  const gap = block.y - (draft.y + draft.height);
  if (gap < -3 || gap > 20) return null;
  const shared = horizontalOverlap(block, draft);
  const basis = Math.min(block.width, draft.width);
  if (shared < basis * 0.35 && Math.abs(block.x - draft.x) > 14) return null;
  return gap + 14 + Math.abs(block.x - draft.x) * 0.05;
}

function rightScore(block: Block, draft: Draft): number | null {
  const gap = block.x - (draft.x + draft.width);
  if (gap < -2 || gap > 70) return null;
  if (verticalOverlap(block, draft) < Math.min(block.height, 10) * 0.2 && Math.abs(block.y - draft.y) > 8) {
    return null;
  }
  if (block.width > 180) return null;
  return gap + Math.abs(block.y - draft.y) * 0.4;
}

function verticalOverlap(block: Block, draft: Draft): number {
  return Math.max(0, Math.min(block.y + block.height, draft.y + draft.height) - Math.max(block.y, draft.y));
}

function horizontalOverlap(block: Block, draft: Draft): number {
  return Math.max(0, Math.min(block.x + block.width, draft.x + draft.width) - Math.max(block.x, draft.x));
}

function applyQuestions(drafts: Draft[], blocks: Block[]): void {
  for (const type of ["checkbox", "radio"] as const) {
    clusterQuestions(drafts.filter((draft) => draft.type === type), blocks);
  }
}

function clusterQuestions(checks: Draft[], blocks: Block[]): void {
  const clusters: Draft[][] = [];
  for (const check of checks) {
    const cluster = clusters.find((items) =>
      items.some((other) => Math.hypot(other.x - check.x, other.y - check.y) < 160),
    );
    if (cluster) cluster.push(check);
    else clusters.push([check]);
  }
  for (const cluster of clusters) {
    const top = Math.max(...cluster.map((item) => item.y + item.height));
    const left = Math.min(...cluster.map((item) => item.x));
    let best: { text: string; score: number } | null = null;
    for (const block of blocks) {
      const gap = block.y - top;
      if (gap < -2 || gap > 42) continue;
      if (block.x > left + 40) continue;
      const label = cleanLabel(block.text, false);
      if (!label) continue;
      const score = gap + Math.abs(block.x - left) * 0.1;
      if (!best || score < best.score) best = { text: label, score };
    }
    if (!best) continue;
    for (const check of cluster) {
      if (check.type === "radio") {
        if (!check.group || check.group.startsWith("__cluster")) check.group = best.text;
        continue;
      }
      if (check.option && (!check.name || check.name === best.text || check.name === check.option)) {
        check.name = `${best.text} — ${check.option}`;
      } else if (!check.name) check.name = best.text;
    }
  }
}

function propagateGridNames(drafts: Draft[]): void {
  const cells = drafts.filter((draft) => draft.source === "grid" && draft.column !== undefined);
  const columns = new Map<string, Draft[]>();
  for (const cell of cells) {
    const key = `${cell.page}:${cell.column}`;
    const list = columns.get(key) ?? [];
    list.push(cell);
    columns.set(key, list);
  }
  for (const list of columns.values()) {
    list.sort((a, b) => (b.row ?? 0) - (a.row ?? 0));
    let inherited = "";
    for (const cell of list) {
      if (cell.name) {
        inherited = cell.name;
        continue;
      }
      if (inherited) cell.name = inherited;
    }
  }
}

export function cleanLabel(raw: string, allowShort: boolean): string | null {
  let text = raw.replace(/\s+/g, " ").trim();
  text = text.replace(/[.:：|/\\*\-_]+$/g, "").trim();
  text = text.replace(/^[.:：|/\\*\-_]+/g, "").trim();
  if (!text) return null;
  if (!allowShort && text.length < 2) return null;
  if (text.length > 48) return null;
  if (text.split(" ").length > 8) return null;
  if (!/[A-Za-z0-9]/.test(text)) return null;
  if (/_{2,}/.test(text)) return null;
  return text;
}

function uniqueName(base: string, used: Set<string>, group: boolean): string {
  const cleaned = (cleanLabel(base, true) || base).replace(/\./g, " ").replace(/\s+/g, " ").trim();
  const root = cleaned || (group ? "Choices" : "Text");
  if (!used.has(root.toLowerCase())) {
    used.add(root.toLowerCase());
    return root;
  }
  let n = 2;
  while (used.has(`${root} ${n}`.toLowerCase())) n += 1;
  const name = `${root} ${n}`;
  used.add(name.toLowerCase());
  return name;
}

export function nextSequentialName(type: FieldType, fields: Field[]): string {
  const prefix = FALLBACK[type];
  const used = new Set(fields.map((field) => field.name.toLowerCase()));
  let n = 1;
  while (used.has(`${prefix}${n}`.toLowerCase())) n += 1;
  return `${prefix}${n}`;
}

function round(value: number): number {
  return Math.round(value * 100) / 100;
}
