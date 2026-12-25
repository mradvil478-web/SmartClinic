import { labCatalogCsv } from "@/lib/lab-catalog-csv";

export function GET() {
  return new Response(labCatalogCsv(), { headers: {
    "Content-Type": "text/csv; charset=utf-8",
    "Content-Disposition": 'attachment; filename="catalogue-analyses.csv"',
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
  } });
}
