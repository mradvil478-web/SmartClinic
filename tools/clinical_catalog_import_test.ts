import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import source from '../data/clinical-catalog-import.json';
import {REASON_CATALOG, DIAGNOSIS_CATALOG, specialtyReasonOptions, diagnosisOptions, patientFollowUpOptions, CLINICAL_CATALOG_SOURCE_SHA256} from '../lib/clinical-catalog';
import {clinicalCatalogCsv} from '../lib/clinical-catalog-csv';
import {isLocalDiagnosis} from '../lib/clinical-catalog-extra';
assert.equal(createHash('sha256').update(readFileSync('data/catalogue-clinique-import.csv')).digest('hex'), CLINICAL_CATALOG_SOURCE_SHA256);
assert.equal(source.rows.length,2025);assert.equal(REASON_CATALOG.length,1046);assert.equal(DIAGNOSIS_CATALOG.length,979);assert.equal(new Set(source.rows.map(x=>x.identifiant)).size,2025);
for(const row of source.rows){const item=(row.type==='Motif'?REASON_CATALOG:DIAGNOSIS_CATALOG).find(x=>x.id===row.identifiant)!;assert(item);assert.equal(item.label,row.libellé);assert.equal(item.group,row.groupe);assert.equal(item.sourceSpecialties,row.spécialités_indicatives);assert.deepEqual(item.synonyms,row.synonymes.split('|').map(x=>x.trim()).filter(Boolean));}
const cardio=specialtyReasonOptions('Cardiologie',[]);assert(cardio.some(x=>x.label==='Palpitations'));assert(!cardio.some(x=>x.label==='Suivi de l’asthme'));assert.equal(specialtyReasonOptions('spécialité inconnue',[]).length,0);assert(!specialtyReasonOptions('Cardiologie',['Motif personnel absent']).some(x=>x.id==='Motif personnel absent'));assert(diagnosisOptions('Cardiologie',[]).some(x=>x.id==='DIA-0001'&&x.keywords?.includes('HTA')));assert(isLocalDiagnosis('DIA-0001'));assert(!diagnosisOptions('Cardiologie',[]).some(x=>x.id==='I10'));assert(!patientFollowUpOptions().some(x=>x.label==='Palpitations'));assert(patientFollowUpOptions().some(x=>x.label==='Hypertension essentielle'));assert(patientFollowUpOptions().every(x=>DIAGNOSIS_CATALOG.some(d=>d.label===x.label)));
const csv=clinicalCatalogCsv();assert(csv.startsWith('\uFEFF"type";"identifiant";"libellé";"groupe";"spécialités_indicatives";"synonymes"'));assert(csv.includes('DIA-0001'));assert.equal(csv.split('\r\n').length,2027);
console.log('OK catalogue clinique importé : champs, identifiants, spécialités, synonymes et export');
