import { extractVectors } from "./extract";
import { detectFromGeometry } from "./geometry";
import { nameDrafts } from "./names";
import type { Box, Draft, Field, HLine, PageInfo, TextRun, VLine } from "./types";

export type RasterPage = {
  hLines: HLine[];
  vLines: VLine[];
  boxes: Box[];
  circles: Box[];
  texts: TextRun[];
};

type PdfjsModule = typeof import("pdfjs-dist");

export type Analysis = {
  pages: PageInfo[];
  fields: Field[];
  warnings: string[];
};

export async function analyzePdf(
  data: Uint8Array,
  options: {
    onStatus?: (message: string) => void;
    rasterize?: (pageNumber: number, page: unknown, readWords: boolean) => Promise<RasterPage | null>;
  } = {},
): Promise<Analysis> {
  const pdfjs = await loadPdfjs();
  const task = pdfjs.getDocument({ data: data.slice(), useSystemFonts: true });
  let doc;
  try {
    doc = await task.promise;
  } catch (error) {
    const name = error instanceof Error ? error.name : "";
    if (name === "PasswordException") {
      throw new Error("This PDF is password protected. Remove the password, then open it again.");
    }
    throw new Error("That file could not be read as a PDF.");
  }

  const warnings: string[] = [];
  const pages: PageInfo[] = [];
  const drafts: Draft[] = [];
  const textsByPage: TextRun[][] = [];

  for (let number = 1; number <= doc.numPages; number++) {
    options.onStatus?.(`Reading page ${number} of ${doc.numPages}`);
    const page = await doc.getPage(number);
    const view = page.view;
    const width = view[2] - view[0];
    const height = view[3] - view[1];
    pages.push({ width, height, rotation: page.rotate ?? 0 });

    const content = await page.getTextContent();
    let texts = textRuns(content.items as TextItem[]);
    const operators = await page.getOperatorList();
    let vectors = extractVectors(operators.fnArray, operators.argsArray, pdfjs.OPS as unknown as Record<string, number>);
    const annotations = (await page.getAnnotations()) as WidgetAnnotation[];
    const widgets = widgetsToDrafts(number - 1, annotations);

    const drawn = vectors.hLines.length + vectors.vLines.length + vectors.boxes.length;
    const chars = texts.reduce((sum, run) => sum + run.text.replace(/\s/g, "").length, 0);
    const needsRaster = drawn < 3 && chars < 40;
    if (needsRaster && options.rasterize) {
      options.onStatus?.(`Looking for lines on page ${number}`);
      const raster = await options.rasterize(number, page, chars < 20);
      if (raster) {
        vectors = { hLines: raster.hLines, vLines: raster.vLines, boxes: raster.boxes, circles: raster.circles };
        if (chars < 20 && raster.texts.length) {
          texts = raster.texts;
          warnings.push(`Page ${number} is a picture, so its labels were read from the image.`);
        } else if (chars < 20) {
          warnings.push(`Page ${number} is a picture, and its labels could not be read.`);
        }
      }
    }

    const found = detectFromGeometry(number - 1, {
      width,
      height,
      texts,
      hLines: vectors.hLines,
      vLines: vectors.vLines,
      boxes: vectors.boxes,
      circles: vectors.circles,
    });
    drafts.push(...widgets, ...found);
    textsByPage.push(texts);
  }

  const used = new Set<string>();
  const fields = pages.flatMap((_, index) =>
    nameDrafts(
      drafts.filter((draft) => draft.page === index),
      textsByPage[index] ?? [],
      used,
    ),
  );
  fields.forEach((field, index) => {
    field.id = `f${index + 1}`;
  });
  if (fields.some((field) => /^(Text|Check Box|Radio|Signature|Dropdown)\d+$/.test(field.name))) {
    warnings.push("Labels that could not be read were numbered. Select a field to rename it.");
  }
  return { pages, fields, warnings: unique(warnings) };
}

type TextItem = {
  str?: string;
  width?: number;
  height?: number;
  transform?: number[];
  fontName?: string;
};

function textRuns(items: TextItem[]): TextRun[] {
  const runs: TextRun[] = [];
  for (const item of items) {
    if (!item.str || !item.transform) continue;
    runs.push({
      text: item.str,
      x: item.transform[4] ?? 0,
      y: item.transform[5] ?? 0,
      width: item.width ?? 0,
      height: item.height ?? 0,
      fontName: item.fontName,
    });
  }
  return runs;
}

type WidgetAnnotation = {
  subtype?: string;
  fieldType?: string;
  fieldName?: string;
  rect?: number[];
  checkBox?: boolean;
  radioButton?: boolean;
  buttonValue?: string;
  exportValue?: string;
  required?: boolean;
  multiLine?: boolean;
  options?: { displayValue?: string; exportValue?: string }[];
};

function widgetsToDrafts(page: number, annotations: WidgetAnnotation[]): Draft[] {
  const drafts: Draft[] = [];
  for (const annotation of annotations) {
    if (annotation.subtype !== "Widget" || !annotation.rect) continue;
    const [x1, y1, x2, y2] = annotation.rect;
    const x = Math.min(x1, x2);
    const y = Math.min(y1, y2);
    const width = Math.abs(x2 - x1);
    const height = Math.abs(y2 - y1);
    if (width < 4 || height < 4) continue;
    let type: Draft["type"] = "text";
    if (annotation.fieldType === "Sig") type = "signature";
    else if (annotation.radioButton) type = "radio";
    else if (annotation.checkBox || annotation.fieldType === "Btn") type = "checkbox";
    else if (annotation.fieldType === "Ch") type = "dropdown";
    const options = (annotation.options ?? [])
      .map((option) => option.displayValue || option.exportValue || "")
      .filter(Boolean);
    drafts.push({
      page,
      type,
      x,
      y,
      width,
      height,
      name: annotation.radioButton ? undefined : annotation.fieldName,
      group: annotation.radioButton ? annotation.fieldName : undefined,
      option: annotation.radioButton ? annotation.buttonValue || annotation.exportValue || "Option" : undefined,
      required: Boolean(annotation.required),
      multiline: Boolean(annotation.multiLine),
      options,
      source: "widget",
    });
  }
  return drafts;
}

async function loadPdfjs(): Promise<PdfjsModule> {
  if (typeof window === "undefined") {
    return (await import("pdfjs-dist/legacy/build/pdf.mjs")) as unknown as PdfjsModule;
  }
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = "/ruled/pdf.worker.min.mjs";
  return pdfjs;
}

function unique(values: string[]): string[] {
  return [...new Set(values)];
}
