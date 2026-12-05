import type { TextRun } from "./types";

type Word = {
  text?: string;
  confidence?: number;
  bbox?: { x0: number; y0: number; x1: number; y1: number };
};

type OcrWorker = {
  setParameters: (params: Record<string, string>) => Promise<unknown>;
  recognize: (image: HTMLCanvasElement) => Promise<{ data: { words?: Word[] } }>;
};

let workerPromise: Promise<OcrWorker> | null = null;

export async function recognizeCanvas(canvas: HTMLCanvasElement): Promise<TextRun[]> {
  const worker = await getWorker();
  await worker.setParameters({
    tessedit_pageseg_mode: "11",
    user_defined_dpi: "150",
  });
  const result = await worker.recognize(canvas);
  const runs: TextRun[] = [];
  for (const word of result.data.words ?? []) {
    if (!word.text || !word.bbox || (word.confidence ?? 0) < 35) continue;
    const text = word.text.trim();
    if (!text) continue;
    runs.push({
      text,
      x: word.bbox.x0,
      y: word.bbox.y0,
      width: Math.max(1, word.bbox.x1 - word.bbox.x0),
      height: Math.max(1, word.bbox.y1 - word.bbox.y0),
    });
  }
  return runs;
}

async function getWorker(): Promise<OcrWorker> {
  if (!workerPromise) {
    workerPromise = import("tesseract.js").then(({ createWorker }) =>
      createWorker("eng", 1, {
        workerPath: "/ruled/tesseract/worker.min.js",
        corePath: "/ruled/tesseract/tesseract-core-lstm.wasm.js",
        langPath: "/ruled/tessdata",
        gzip: true,
        workerBlobURL: false,
      }),
    ) as Promise<OcrWorker>;
  }
  return workerPromise;
}
