import assert from 'node:assert/strict';
import {demoPathologiesByPatient} from '../lib/demo-pathologies';
import {DIAGNOSIS_CATALOG} from '../lib/clinical-catalog';
import {APP_TODAY,dashboard,fileOf} from '../lib/mock-data';
import {clinicalStatusOf} from '../lib/pathology-status';
import {activePatientPathologies} from '../lib/patient-followups';
const seeded=demoPathologiesByPatient(), seenIds=new Set<string>(), statuses=new Set<string>(), specialties=new Set<string>();
for (const [id, entries] of Object.entries(seeded)) {
 const patient=dashboard.patients.find(p=>p.id===id);assert(patient,`Patient ${id}`);
 const visible=fileOf(patient).pathologies??[];
 for(const entry of entries){
  assert(visible.some(item=>item.id===entry.id),`Missing seed ${entry.id}`);assert(!seenIds.has(entry.id));seenIds.add(entry.id);
  const diagnosis=DIAGNOSIS_CATALOG.find(x=>x.id===entry.diagnosisId);assert(diagnosis);assert.equal(entry.name,diagnosis.label);diagnosis.specialties.forEach(x=>specialties.add(x));
  let last='';for(const event of entry.events){assert(event.date>=last && event.date<=APP_TODAY,`${entry.id}: ${event.date}`);assert(!patient.born||event.date>=patient.born);last=event.date;}
  const status=clinicalStatusOf(entry);statuses.add(status);
  assert.equal(activePatientPathologies(patient).some(x=>x.id===entry.id),['active','recurrence','relapse'].includes(status));
 }
}
for(const status of ['active','inactive','remission','recurrence','relapse','unknown']) assert(statuses.has(status),status);
assert(specialties.size>=5);assert.equal(clinicalStatusOf(fileOf(dashboard.patients.find(p=>p.id==='p-1')!).pathologies!.find(p=>p.name==='Appendicite aiguë')!),'resolved');
console.log('OK exemples fictifs, catalogue, dates, statuts et suivis',seenIds.size,'pathologies',specialties.size,'spécialités');

// Audit every initial pathology, including the older demo examples.
for (const patient of dashboard.patients) for (const item of fileOf(patient).pathologies ?? []) {
 const match = DIAGNOSIS_CATALOG.find(d => d.id === item.diagnosisId);
 assert(match && match.label === item.name, `${patient.id}: ${item.name} (${item.diagnosisId ?? 'sans identifiant'})`);
}
console.log('OK toutes les pathologies fictives initiales correspondent à un diagnostic du catalogue');
