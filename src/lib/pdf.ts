import { PDFDocument, StandardFonts, rgb } from "pdf-lib";

function pageSize(printSize: string): [number, number] {
  switch (printSize) {
    case "business_card":
      return [85 * 2.83465, 55 * 2.83465];
    case "a5":
      return [148 * 2.83465, 210 * 2.83465];
    default:
      return [105 * 2.83465, 148 * 2.83465];
  }
}

export async function buildKurzinfoPdf(
  title: string,
  body: string,
  printSize: string,
): Promise<Uint8Array> {
  const [w, h] = pageSize(printSize);
  const doc = await PDFDocument.create();
  const page = doc.addPage([w, h]);
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  page.drawText(title.slice(0, 60), {
    x: 24,
    y: h - 36,
    size: 14,
    font: bold,
    color: rgb(0.1, 0.12, 0.16),
  });
  let y = h - 60;
  for (const line of body.split(/\s+/).reduce<string[]>((acc, word) => {
    const last = acc[acc.length - 1] ?? "";
    if ((last + " " + word).trim().length > 42) acc.push(word);
    else acc[acc.length - 1] = (last + " " + word).trim();
    return acc.length ? acc : [word];
  }, [])) {
    if (y < 40) break;
    page.drawText(line.slice(0, 48), {
      x: 24,
      y,
      size: 10,
      font,
      color: rgb(0.2, 0.22, 0.26),
    });
    y -= 14;
  }
  page.drawText("QR -> Bewerbungsmappe", {
    x: 24,
    y: 24,
    size: 9,
    font,
    color: rgb(0.15, 0.55, 0.5),
  });
  return doc.save();
}
