import { PDFDocument, PDFPage, StandardFonts, rgb } from "pdf-lib";

const ink = rgb(0.12, 0.12, 0.12);

export async function buildSampleForm(): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const page = doc.addPage([612, 792]);

  page.drawText("Employee intake", { x: 72, y: 740, size: 18, font: bold, color: ink });

  page.drawText("Full name", { x: 72, y: 700, size: 12, font, color: ink });
  page.drawLine({ start: { x: 150, y: 698 }, end: { x: 400, y: 698 }, thickness: 0.8, color: ink });

  page.drawText("Start date", { x: 420, y: 700, size: 12, font, color: ink });
  page.drawLine({ start: { x: 490, y: 698 }, end: { x: 540, y: 698 }, thickness: 0.8, color: ink });

  page.drawText("Email", { x: 72, y: 656, size: 12, font, color: ink });
  page.drawRectangle({ x: 140, y: 650, width: 250, height: 18, borderWidth: 1, borderColor: ink });

  page.drawText("Department", { x: 72, y: 616, size: 12, font, color: ink });
  page.drawRectangle({ x: 160, y: 610, width: 200, height: 18, borderWidth: 1, borderColor: ink });

  page.drawText("Notes", { x: 72, y: 572, size: 12, font, color: ink });
  page.drawRectangle({ x: 72, y: 470, width: 468, height: 86, borderWidth: 1, borderColor: ink });

  page.drawText("Benefits", { x: 72, y: 440, size: 13, font: bold, color: ink });
  drawCheck(page, 72, 408);
  page.drawText("Medical", { x: 90, y: 408, size: 12, font, color: ink });
  drawCheck(page, 72, 384);
  page.drawText("Dental", { x: 90, y: 384, size: 12, font, color: ink });
  drawCheck(page, 210, 408);
  page.drawText("Vision", { x: 228, y: 408, size: 12, font, color: ink });

  page.drawText("Eligible", { x: 360, y: 440, size: 13, font: bold, color: ink });
  page.drawEllipse({ x: 372, y: 414, xScale: 6, yScale: 6, borderWidth: 1, borderColor: ink });
  page.drawText("Yes", { x: 384, y: 408, size: 12, font, color: ink });
  page.drawEllipse({ x: 372, y: 390, xScale: 6, yScale: 6, borderWidth: 1, borderColor: ink });
  page.drawText("No", { x: 384, y: 384, size: 12, font, color: ink });

  const xs = [72, 250, 360, 540];
  const ys = [250, 278, 306, 334];
  for (const y of ys) {
    page.drawLine({ start: { x: xs[0], y }, end: { x: xs[3], y }, thickness: 0.8, color: ink });
  }
  for (const x of xs) {
    page.drawLine({ start: { x, y: ys[0] }, end: { x, y: ys[3] }, thickness: 0.8, color: ink });
  }
  page.drawText("Item", { x: 80, y: 314, size: 11, font: bold, color: ink });
  page.drawText("Qty", { x: 258, y: 314, size: 11, font: bold, color: ink });
  page.drawText("Cost", { x: 368, y: 314, size: 11, font: bold, color: ink });

  page.drawText("Phone", { x: 72, y: 200, size: 12, font, color: ink });
  page.drawText("______________", { x: 130, y: 200, size: 12, font, color: ink });

  page.drawText("Signature", { x: 72, y: 140, size: 12, font, color: ink });
  page.drawLine({ start: { x: 150, y: 138 }, end: { x: 340, y: 138 }, thickness: 0.8, color: ink });
  page.drawText("Date signed", { x: 360, y: 140, size: 12, font, color: ink });
  page.drawLine({ start: { x: 445, y: 138 }, end: { x: 540, y: 138 }, thickness: 0.8, color: ink });

  return doc.save();
}

function drawCheck(page: PDFPage, x: number, y: number) {
  page.drawRectangle({ x, y, width: 12, height: 12, borderWidth: 1, borderColor: ink });
}
