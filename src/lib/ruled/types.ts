export type FieldType = "text" | "checkbox" | "radio" | "dropdown" | "signature";

export type Field = {
  id: string;
  page: number;
  type: FieldType;
  name: string;
  option: string;
  group: string;
  x: number;
  y: number;
  width: number;
  height: number;
  required: boolean;
  multiline: boolean;
  options: string[];
};

export type TextRun = {
  text: string;
  x: number;
  y: number;
  width: number;
  height: number;
  fontName?: string;
};

export type HLine = {
  x1: number;
  x2: number;
  y: number;
  thickness: number;
};

export type VLine = {
  y1: number;
  y2: number;
  x: number;
  thickness: number;
};

export type Box = {
  x: number;
  y: number;
  width: number;
  height: number;
};

export type DraftSource =
  | "widget"
  | "glyph"
  | "circle"
  | "box"
  | "grid"
  | "underscore"
  | "line";

export type Draft = {
  page: number;
  type: FieldType;
  x: number;
  y: number;
  width: number;
  height: number;
  name?: string;
  option?: string;
  group?: string;
  multiline?: boolean;
  required?: boolean;
  options?: string[];
  source: DraftSource;
  column?: number;
  row?: number;
};

export type PageGeometry = {
  width: number;
  height: number;
  texts: TextRun[];
  hLines: HLine[];
  vLines: VLine[];
  boxes: Box[];
  circles: Box[];
};

export type PageInfo = {
  width: number;
  height: number;
  rotation: number;
};

export const FIELD_TYPES: FieldType[] = [
  "text",
  "checkbox",
  "radio",
  "dropdown",
  "signature",
];

export function emptyField(partial: Omit<Field, "option" | "group" | "required" | "multiline" | "options"> & Partial<Field>): Field {
  return {
    option: "",
    group: "",
    required: false,
    multiline: false,
    options: [],
    ...partial,
  };
}
