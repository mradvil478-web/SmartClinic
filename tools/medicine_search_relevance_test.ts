import assert from 'node:assert/strict';
import {medicineSearchScore} from '../lib/search-normalization';
assert.equal(medicineSearchScore('AMLOR','LORNADO',['LORNOXICAM','LORNOXICAM']),null);
assert.equal(medicineSearchScore('AMLOR','AMLOR',['AMLODIPINE','5MG']),0);
assert.equal(medicineSearchScore('amlodipine 5 mg','AMLOR',['AMLODIPINE','5MG']),5);
assert.equal(medicineSearchScore('amlodipine 10mg','AMLOR',['AMLODIPINE','5MG']),null);
assert.equal(medicineSearchScore('amlor 5mg','AMLOR',['AMLODIPINE','5MG']),3);
console.log('OK recherche champs séparés, ordre et dosage');
