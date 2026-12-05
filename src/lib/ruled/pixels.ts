import type { Box, HLine, VLine } from "./types";

export type PointMapper = {
  convertToPdfPoint(x: number, y: number): [number, number];
};

export function mapInkToPdf(
  ink: { hLines: HLine[]; vLines: VLine[]; boxes: Box[]; circles: Box[] },
  mapper: PointMapper,
): { hLines: HLine[]; vLines: VLine[]; boxes: Box[]; circles: Box[] } {
  return {
    hLines: ink.hLines.map((line) => {
      const [x1, y1] = mapper.convertToPdfPoint(line.x1, line.y);
      const [x2, y2] = mapper.convertToPdfPoint(line.x2, line.y);
      return {
        x1: Math.min(x1, x2),
        x2: Math.max(x1, x2),
        y: (y1 + y2) / 2,
        thickness: line.thickness,
      };
    }),
    vLines: ink.vLines.map((line) => {
      const [x1, y1] = mapper.convertToPdfPoint(line.x, line.y1);
      const [x2, y2] = mapper.convertToPdfPoint(line.x, line.y2);
      return {
        x: (x1 + x2) / 2,
        y1: Math.min(y1, y2),
        y2: Math.max(y1, y2),
        thickness: line.thickness,
      };
    }),
    boxes: ink.boxes.map((box) => {
      const [x1, y1] = mapper.convertToPdfPoint(box.x, box.y + box.height);
      const [x2, y2] = mapper.convertToPdfPoint(box.x + box.width, box.y);
      return {
        x: Math.min(x1, x2),
        y: Math.min(y1, y2),
        width: Math.abs(x2 - x1),
        height: Math.abs(y2 - y1),
      };
    }),
    circles: ink.circles.map((box) => {
      const [x1, y1] = mapper.convertToPdfPoint(box.x, box.y + box.height);
      const [x2, y2] = mapper.convertToPdfPoint(box.x + box.width, box.y);
      return {
        x: Math.min(x1, x2),
        y: Math.min(y1, y2),
        width: Math.abs(x2 - x1),
        height: Math.abs(y2 - y1),
      };
    }),
  };
}

export function canvasViewport(canvasWidth: number, canvasHeight: number, pageWidth: number, pageHeight: number) {
  const sx = pageWidth / canvasWidth;
  const sy = pageHeight / canvasHeight;
  return {
    width: canvasWidth,
    height: canvasHeight,
    convertToViewportPoint(x: number, y: number): [number, number] {
      return [x / sx, (pageHeight - y) / sy];
    },
    convertToPdfPoint(x: number, y: number): [number, number] {
      return [x * sx, pageHeight - y * sy];
    },
  };
}

export function grayFromImageData(data: Uint8ClampedArray, pixelCount: number): Uint8Array {
  const gray = new Uint8Array(pixelCount);
  for (let pixel = 0, index = 0; pixel < pixelCount; pixel++, index += 4) {
    gray[pixel] = (data[index] * 0.299 + data[index + 1] * 0.587 + data[index + 2] * 0.114) | 0;
  }
  return gray;
}
