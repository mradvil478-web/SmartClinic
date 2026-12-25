import assert from 'node:assert/strict';
import workbook from '../data/clinical-catalog-drive.json';
import { REASON_CATALOG, DIAGNOSIS_CATALOG, diagnosisOptions, reasonOptions } from '../lib/clinical-catalog';
import { DIAGNOSES, CONSULT_REASONS } from '../lib/mock-data';
import { clinicalCatalogCsv } from '../lib/clinical-catalog-csv';
assert.equal(workbook.rows.length, 2056);
assert.equal(REASON_CATALOG.length,1062); assert.equal(DIAGNOSIS_CATALOG.length,994);
assert.equal(new Set(DIAGNOSES.map(x=>x.code)).size,DIAGNOSES.length);
assert.equal(new Set(CONSULT_REASONS.map(x=>x.reason)).size,CONSULT_REASONS.length);
const byId = new Map([...REASON_CATALOG,...DIAGNOSIS_CATALOG].map(item=>[item.id,item]));
for(const row of workbook.rows) {
 const entry=byId.get(row.identifiant_interne!); assert(entry, row.identifiant_interne!);
 assert.equal(entry.label,row.libellé); assert.equal(entry.group,row.groupe);
 assert.equal(entry.sourceSpecialties,row.spécialités_indicatives ?? undefined);
 assert.equal(entry.source,row.source);
 if(row.type==='Diagnostic' && row.source==='enrichissement') {
   const d=DIAGNOSIS_CATALOG.find(x=>x.id===row.identifiant_interne)!;
   assert(d.code.startsWith('local-dx:drive:'));
   assert.equal(d.historicalCode,row.code_historique_non_vérifié ?? undefined);
 }
}
assert(reasonOptions(undefined,[]).some(x=>x.label==='Malaise général'));
const dx=diagnosisOptions(undefined,[]).find(x=>x.label==='Rhinopharyngite aiguë');
assert(dx?.id.startsWith('local-dx:drive:')); assert(dx.note?.includes('non vérifié'));
assert(DIAGNOSIS_CATALOG.some(x=>x.code==='I10'));
assert(clinicalCatalogCsv().includes('Code proposé dans le fichier, non vérifié'));
console.log('OK tableur : 1062 motifs, 994 diagnostics, identifiants, provenance et codes non vérifiés');
