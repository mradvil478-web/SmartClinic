import assert from 'node:assert/strict';
import imported from '../data/clinical-catalog-import.json';
import { REASON_CATALOG, DIAGNOSIS_CATALOG, type CatalogEntry } from '../lib/clinical-catalog';
import { clinicalCatalogCsv } from '../lib/clinical-catalog-csv';

/* Le fichier importé est la source unique du catalogue : une ligne, une fiche, et une seule. */
assert.equal(REASON_CATALOG.length + DIAGNOSIS_CATALOG.length, imported.rows.length);
assert.match(imported.sha256, /^[0-9a-f]{64}$/);
assert.equal(imported.rows.every(row => row.identifiant && row.libellé && row.groupe), true);
assert.equal(new Set(imported.rows.map(row => row.identifiant)).size, imported.rows.length);

const byId = new Map<string, CatalogEntry>([...REASON_CATALOG, ...DIAGNOSIS_CATALOG].map(item => [item.id, item]));
for (const row of imported.rows) {
  const entry = byId.get(row.identifiant);
  assert(entry, row.identifiant);
  assert.equal(entry.label, row.libellé, row.identifiant);
  assert.equal(entry.group, row.groupe, row.identifiant);
  assert.equal(entry.sourceSpecialties, row.spécialités_indicatives ?? undefined, row.identifiant);
  const pool = row.type === 'Motif' ? REASON_CATALOG : DIAGNOSIS_CATALOG;
  assert(pool.some(item => item === entry), row.identifiant);
}

/* L’export CSV reprend les six colonnes, neutralise les formules et suit le fichier. */
const csv = clinicalCatalogCsv();
assert(csv.startsWith('\uFEFF'));
assert(csv.includes('"type";"identifiant";"libellé";"groupe";"spécialités_indicatives";"synonymes"'));
assert.equal(csv.trimEnd().split('\r\n').length, imported.rows.length + 1);
assert.equal(/;"[=+@]/.test(csv), false);
assert.equal(/^[\s\S]*;"[^"]*"\s*$/m.test(csv.split('\r\n')[1]), true);
console.log(`OK import : ${imported.rows.length} lignes, provenance, identifiants et export CSV fidèle`);
