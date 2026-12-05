import {
  PDFDocument,
  StandardFonts,
  rgb,
  type PDFFont,
  type PDFPage,
} from "pdf-lib";
import type { Field, PageInfo } from "./types";

const border = rgb(0.18, 0.38, 0.32);
const fill = rgb(0.93, 0.97, 0.95);

export async function buildFillablePdf(
  source: { kind: "pdf"; bytes: Uint8Array } | { kind: "image"; bytes: Uint8Array; mime: string; pages: PageInfo[] },
  fields: Field[],
): Promise<Uint8Array> {
  const doc =
    source.kind === "pdf" ? await PDFDocument.load(source.bytes.slice()) : await PDFDocument.create();
  if (source.kind === "image") {
    await embedImagePage(doc, source.bytes, source.mime, source.pages[0]);
  }

  const font = await doc.embedFont(StandardFonts.Helvetica);
  const form = doc.getForm();
  for (const existing of [...form.getFields()]) {
    form.removeField(existing);
  }

  const pages = doc.getPages();
  const ordered = uniqueExportNames(fields).sort((a, b) => a.page - b.page || b.y - a.y || a.x - b.x);
  const radios = new Map<string, Field[]>();

  for (const field of ordered) {
    const page = pages[field.page];
    if (!page) continue;
    if (field.type === "radio") {
      const key = `${field.page}:${field.group || field.name}`;
      const list = radios.get(key) ?? [];
      list.push(field);
      radios.set(key, list);
      continue;
    }
    addSingle(form, page, font, field);
  }

  for (const group of radios.values()) {
    const page = pages[group[0].page];
    if (!page) continue;
    const radio = form.createRadioGroup(safeName(group[0].group || group[0].name));
    if (group.some((field) => field.required)) radio.enableRequired();
    const seen = new Set<string>();
    for (const field of group) {
      let option = field.option || "Option";
      if (seen.has(option)) option = `${option} ${seen.size + 1}`;
      seen.add(option);
      radio.addOptionToPage(option, page, {
        x: field.x,
        y: field.y,
        width: Math.max(10, field.width),
        height: Math.max(10, field.height),
        borderColor: border,
        borderWidth: 0.8,
        backgroundColor: fill,
      });
    }
  }

  form.updateFieldAppearances(font);
  return doc.save();
}

function addSingle(
  form: ReturnType<PDFDocument["getForm"]>,
  page: PDFPage,
  font: PDFFont,
  field: Field,
) {
  const box = {
    x: field.x,
    y: field.y,
    width: Math.max(8, field.width),
    height: Math.max(8, field.height),
    borderColor: border,
    borderWidth: field.type === "checkbox" ? 1 : 0.8,
    backgroundColor: fill,
    font,
  };
  const name = safeName(field.name);

  if (field.type === "checkbox") {
    const check = form.createCheckBox(name);
    if (field.required) check.enableRequired();
    check.addToPage(page, box);
    return;
  }

  if (field.type === "dropdown") {
    const dropdown = form.createDropdown(name);
    const options = field.options.length ? field.options : ["Yes", "No"];
    dropdown.setOptions(options);
    if (field.required) dropdown.enableRequired();
    dropdown.addToPage(page, box);
    dropdown.setFontSize(Math.min(12, Math.max(8, field.height * 0.55)));
    return;
  }

  const text = form.createTextField(name);
  if (field.multiline || field.height >= 32) text.enableMultiline();
  if (field.required) text.enableRequired();
  text.addToPage(page, box);
  text.setFontSize(field.type === "signature" ? 14 : Math.min(12, Math.max(9, field.height * 0.55)));
}

async function embedImagePage(doc: PDFDocument, bytes: Uint8Array, mime: string, pageInfo?: PageInfo) {
  const image = mime.includes("png") ? await doc.embedPng(bytes) : await doc.embedJpg(bytes);
  const width = pageInfo?.width ?? image.width;
  const height = pageInfo?.height ?? image.height;
  const page = doc.addPage([width, height]);
  page.drawImage(image, { x: 0, y: 0, width, height });
}

function uniqueExportNames(fields: Field[]): Field[] {
  const used = new Set<string>();
  const groups = new Map<string, string>();
  const claim = (base: string) => {
    const root = safeName(base);
    if (!used.has(root.toLowerCase())) {
      used.add(root.toLowerCase());
      return root;
    }
    let n = 2;
    while (used.has(`${root} ${n}`.toLowerCase())) n += 1;
    const name = `${root} ${n}`;
    used.add(name.toLowerCase());
    return name;
  };
  for (const field of fields) {
    if (field.type !== "radio") continue;
    const key = `${field.page}:${field.group || field.name}`;
    if (!groups.has(key)) groups.set(key, claim(field.group || field.name || "Choices"));
  }
  return fields.map((field) => {
    if (field.type === "radio") {
      const group = groups.get(`${field.page}:${field.group || field.name}`) || claim("Choices");
      return { ...field, group, name: group };
    }
    return { ...field, name: claim(field.name) };
  });
}

export function safeName(name: string): string {
  const cleaned = name.replace(/[.[\]()]/g, " ").replace(/\s+/g, " ").trim();
  return cleaned.slice(0, 80) || "Field";
}

export function downloadName(fileName: string): string {
  const base = fileName.replace(/\.[^.]+$/, "") || "form";
  return `${base}-fillable.pdf`;
}
