import assert from 'node:assert/strict';
import { medicineResultsCsv } from '../lib/medicine-csv-export';
import type { MedicineFileEntry } from '../lib/medicine-file';
const csv=medicineResultsCsv([{id:'42',brand:'Été; "test"',dci:'=SUM(1,2)',obs:'\t+FORMULA',packaging:'ligne\n2'} as MedicineFileEntry]);
assert(csv.startsWith('\ufeff"id";'));assert(csv.includes('"Été; ""test"""'));assert(csv.includes('"\'=SUM(1,2)"'));assert(csv.includes('"\'\t+FORMULA"'));assert(csv.includes('"ligne\n2"'));assert(csv.endsWith('\r\n'));
console.log('OK CSV échappement, sécurité et encodage');
