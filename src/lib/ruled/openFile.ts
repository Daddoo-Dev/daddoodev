import { analyzePdf, type RasterPage } from "./analyze";
import { detectInkLines } from "./bitmap";
import { buildFillablePdf } from "./buildPdf";
import { detectFromGeometry } from "./geometry";
import { nameDrafts } from "./names";
import { recognizeCanvas } from "./ocr";
import { canvasViewport, grayFromImageData, mapInkToPdf } from "./pixels";
import { buildSampleForm } from "./sampleForm";
import type { Field, PageInfo, TextRun } from "./types";

export type OpenedDocument = {
  fileName: string;
  kind: "pdf" | "image";
  pdfBytes: Uint8Array | null;
  image: { bytes: Uint8Array; mime: string } | null;
  pages: PageInfo[];
  fields: Field[];
  warnings: string[];
};

const MAX_BYTES = 40 * 1024 * 1024;

export async function openUserFile(file: File, onStatus: (message: string) => void): Promise<OpenedDocument> {
  if (file.size > MAX_BYTES) {
    throw new Error("That file is over 40 MB. Export a smaller PDF or image and try again.");
  }
  const type = file.type.toLowerCase();
  const name = file.name.toLowerCase();
  if (type === "application/pdf" || name.endsWith(".pdf")) {
    onStatus("Opening the PDF");
    const bytes = new Uint8Array(await file.arrayBuffer());
    const analysis = await analyzePdf(bytes, {
      onStatus,
      rasterize: (pageNumber, page, readWords) => rasterizePdfPage(pageNumber, page, readWords, onStatus),
    });
    return {
      fileName: file.name || "form.pdf",
      kind: "pdf",
      pdfBytes: bytes,
      image: null,
      pages: analysis.pages,
      fields: analysis.fields,
      warnings: analysis.warnings,
    };
  }
  if (type.startsWith("image/") || /\.(png|jpe?g|webp|bmp)$/.test(name)) {
    return openImage(file, onStatus);
  }
  throw new Error("Open a PDF, JPG, PNG, or scan.");
}

export async function openSample(onStatus: (message: string) => void): Promise<OpenedDocument> {
  onStatus("Preparing the sample form");
  const bytes = await buildSampleForm();
  const analysis = await analyzePdf(bytes, { onStatus });
  return {
    fileName: "Employee intake.pdf",
    kind: "pdf",
    pdfBytes: new Uint8Array(bytes),
    image: null,
    pages: analysis.pages,
    fields: analysis.fields,
    warnings: analysis.warnings,
  };
}

export async function saveFillable(doc: OpenedDocument): Promise<Uint8Array> {
  if (doc.kind === "pdf" && doc.pdfBytes) {
    return buildFillablePdf({ kind: "pdf", bytes: doc.pdfBytes }, doc.fields);
  }
  if (doc.image) {
    return buildFillablePdf(
      { kind: "image", bytes: doc.image.bytes, mime: doc.image.mime, pages: doc.pages },
      doc.fields,
    );
  }
  throw new Error("There is no document to save.");
}

async function openImage(file: File, onStatus: (message: string) => void): Promise<OpenedDocument> {
  onStatus("Opening the image");
  const url = URL.createObjectURL(file);
  try {
    const img = await loadImage(url);
    const maxWidth = 612;
    const pointScale = img.naturalWidth > maxWidth ? maxWidth / img.naturalWidth : 72 / 96;
    const pageWidth = img.naturalWidth * pointScale;
    const pageHeight = img.naturalHeight * pointScale;
    const canvas = drawFitted(img, 1600);
    onStatus("Looking for lines");
    await pause();
    const gray = grayFromImageData(
      canvas.getContext("2d")!.getImageData(0, 0, canvas.width, canvas.height).data,
      canvas.width * canvas.height,
    );
    const ink = detectInkLines(gray, canvas.width, canvas.height);
    const mapper = canvasViewport(canvas.width, canvas.height, pageWidth, pageHeight);
    const geometry = mapInkToPdf(ink, mapper);
    onStatus("Reading labels");
    let texts: TextRun[] = [];
    const warnings: string[] = [];
    try {
      const words = await recognizeCanvas(canvas);
      texts = words.map((word) => pixelTextToPdf(word, mapper));
      warnings.push("Labels were read from the picture. Numbered fields can be renamed.");
    } catch {
      warnings.push("The picture's labels could not be read, so fields are numbered.");
    }
    const fields = nameDrafts(
      detectFromGeometry(0, {
        width: pageWidth,
        height: pageHeight,
        texts,
        hLines: geometry.hLines,
        vLines: geometry.vLines,
        boxes: geometry.boxes,
        circles: geometry.circles,
      }),
      texts,
    );
    const stored = await storedImage(file, img);
    return {
      fileName: file.name || "scan.jpg",
      kind: "image",
      pdfBytes: null,
      image: stored,
      pages: [{ width: pageWidth, height: pageHeight, rotation: 0 }],
      fields,
      warnings,
    };
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function rasterizePdfPage(
  pageNumber: number,
  page: unknown,
  readWords: boolean,
  onStatus: (message: string) => void,
): Promise<RasterPage | null> {
  const pdfPage = page as {
    getViewport: (params: { scale: number }) => {
      width: number;
      height: number;
      convertToPdfPoint(x: number, y: number): [number, number];
    };
    render: (params: {
      canvas: null;
      canvasContext: CanvasRenderingContext2D;
      viewport: unknown;
    }) => { promise: Promise<void> };
  };
  const base = pdfPage.getViewport({ scale: 1 });
  const scale = Math.min(2, 1500 / base.width);
  const viewport = pdfPage.getViewport({ scale });
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(viewport.width);
  canvas.height = Math.ceil(viewport.height);
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) return null;
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  await pdfPage.render({ canvas: null, canvasContext: context, viewport }).promise;
  const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
  const ink = detectInkLines(
    grayFromImageData(pixels.data, canvas.width * canvas.height),
    canvas.width,
    canvas.height,
  );
  const mapped = mapInkToPdf(ink, viewport);
  let texts: TextRun[] = [];
  if (readWords) {
    onStatus(`Reading labels on page ${pageNumber}`);
    try {
      const words = await recognizeCanvas(canvas);
      texts = words.map((word) => pixelTextToPdf(word, viewport));
    } catch {
      texts = [];
    }
  }
  return { ...mapped, texts };
}

function pixelTextToPdf(word: TextRun, mapper: { convertToPdfPoint(x: number, y: number): [number, number] }): TextRun {
  const [x1, y1] = mapper.convertToPdfPoint(word.x, word.y + word.height);
  const [x2, y2] = mapper.convertToPdfPoint(word.x + word.width, word.y);
  return {
    text: word.text,
    x: Math.min(x1, x2),
    y: Math.min(y1, y2),
    width: Math.abs(x2 - x1),
    height: Math.abs(y2 - y1),
  };
}

function drawFitted(image: HTMLImageElement, maxEdge: number): HTMLCanvasElement {
  const scale = Math.min(1, maxEdge / Math.max(image.naturalWidth, image.naturalHeight));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) throw new Error("This browser could not read that image.");
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvas;
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("That image could not be opened."));
    image.src = url;
  });
}

async function storedImage(file: File, image: HTMLImageElement): Promise<{ bytes: Uint8Array; mime: string }> {
  if (file.type === "image/jpeg" || file.type === "image/jpg") {
    return { bytes: new Uint8Array(await file.arrayBuffer()), mime: "image/jpeg" };
  }
  if (file.type === "image/png") {
    return { bytes: new Uint8Array(await file.arrayBuffer()), mime: "image/png" };
  }
  const canvas = document.createElement("canvas");
  canvas.width = image.naturalWidth;
  canvas.height = image.naturalHeight;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("That image could not be opened.");
  context.drawImage(image, 0, 0);
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((value) => (value ? resolve(value) : reject(new Error("That image could not be opened."))), "image/png");
  });
  return { bytes: new Uint8Array(await blob.arrayBuffer()), mime: "image/png" };
}

function pause(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 20));
}
