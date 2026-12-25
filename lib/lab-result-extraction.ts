import type { ResultValue } from "./mock-data";

type TextItem = { str: string; transform: number[]; width: number };

/** Extract only explicit numeric values in table-like PDF rows. Never infer flags or ranges. */
export function analytesFromPdfItems(items: TextItem[]): ResultValue[] {
  const lines: TextItem[][] = [];
  for (const item of items) {
    if (!item.str.trim()) continue;
    const line = lines.find(
      (group) => Math.abs(group[0].transform[5] - item.transform[5]) < 2,
    );
    if (line) line.push(item);
    else lines.push([item]);
  }
  const rows: ResultValue[] = [];
  for (const line of lines) {
    line.sort((a, b) => a.transform[4] - b.transform[4]);
    const cells: string[] = [];
    let end = -Infinity;
    for (const item of line) {
      const x = item.transform[4];
      if (x - end > 15 || !cells.length) cells.push(item.str.trim());
      else cells[cells.length - 1] += ` ${item.str.trim()}`;
      end = Math.max(end, x + item.width);
    }
    const [label, value, ...reference] = cells;
    if (
      !label ||
      !value ||
      !/[a-zA-ZÀ-ÿ]/.test(label) ||
      /^(?:\d+\.|patient|date|référence|reference|prescription|conditions)/i.test(
        label,
      )
    )
      continue;
    if (
      !/^[-+]?\d+(?:[.,]\d+)?(?:\s*(?:%|[a-zA-Zµμ°/¹²³0-9.^-]+))?$/.test(value)
    )
      continue;
    rows.push({
      label,
      value,
      ...(reference.length ? { range: reference.join(" ") } : {}),
    });
  }
  return rows;
}

/** Local, text-layer PDF extraction; scanned PDFs and images require OCR and are not supported. */
export async function extractLabResults(file: File): Promise<ResultValue[]> {
  if (
    file.type !== "application/pdf" &&
    !file.name.toLowerCase().endsWith(".pdf")
  )
    throw new Error(
      "Les images et PDF scannés ne sont pas encore pris en charge. Saisissez les résultats manuellement.",
    );
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = new URL(
    "pdfjs-dist/build/pdf.worker.min.mjs",
    import.meta.url,
  ).toString();
  const pdf = await pdfjs.getDocument({
    data: new Uint8Array(await file.arrayBuffer()),
  }).promise;
  try {
    if (pdf.numPages > 30)
      throw new Error("Ce PDF dépasse la limite de 30 pages.");
    const rows: ResultValue[] = [];
    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i);
      const content = await page.getTextContent();
      rows.push(
        ...analytesFromPdfItems(
          content.items.filter(
            (item): item is TextItem & typeof item => "str" in item,
          ),
        ),
      );
    }
    return rows;
  } finally {
    await pdf.destroy();
  }
}
