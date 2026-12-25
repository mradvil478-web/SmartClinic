import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DEMO_PRODUCTS } from '../lib/demo-medicine-products';
import { CHRONIC_TREATMENTS, PAST_PRESCRIPTIONS, PRESCRIPTION_TEMPLATES, SEED_MEDICINES, dashboard, runningOf } from '../lib/mock-data';
import type { MedicineFile } from '../lib/medicine-file';
const source: MedicineFile = JSON.parse(readFileSync('public/data/medicaments-product.json','utf8'));
assert.equal(source.products.length,5425);
assert(source.products.every(product => product.availability === 'active'));
const ids = new Set(source.products.map(product => `csv:${product.id}`));
for (const seed of SEED_MEDICINES) assert(ids.has(seed.id), seed.id);
for (const model of PRESCRIPTION_TEMPLATES) for (const line of model.lines) assert(ids.has(line.medicineId), line.medicineId);
for (const p of Object.values(DEMO_PRODUCTS)) {
  const file = source.products.find(item => `csv:${item.id}` === p.id);
  assert(file, `${p.id} absent`);assert.equal(file.availability, 'active');
  for (const field of ['brand','dci','dosage','form','packaging'] as const) assert.equal(p[field], file[field]);
  assert.equal(p.name, [p.brand, `DCI ${p.dci}`, p.dosage, p.form, p.packaging].filter(Boolean).join(' · '));
}
for (const treatment of CHRONIC_TREATMENTS) for (const event of treatment.events) {
  assert(Object.values(DEMO_PRODUCTS).some(product => product.id === event.medicineId && product.name === event.name));
}
for (const records of Object.values(PAST_PRESCRIPTIONS)) for (const record of records) for (const line of record.lines) assert(Object.values(DEMO_PRODUCTS).some(product => product.id === line.medicineId && product.name === line.name));
assert.deepEqual(dashboard.results, []);
assert.equal(runningOf(CHRONIC_TREATMENTS[0]).length,5);
assert.equal(runningOf(CHRONIC_TREATMENTS[1]).length,1);
assert.equal(CHRONIC_TREATMENTS[0].events.find(e=>e.id==='ce-4')?.posology, '1 cp matin et soir');
console.log('OK données fictives : produits et identifiants CSV, historique et traitements actifs');
