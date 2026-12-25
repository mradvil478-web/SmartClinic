import { clinicalCatalogCsv } from "@/lib/clinical-catalog-csv";

export function GET() {
  return new Response(clinicalCatalogCsv(), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="catalogue-clinique-motifs-diagnostics.csv"',
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
