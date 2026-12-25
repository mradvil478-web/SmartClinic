import assert from 'node:assert/strict';import {initialState,reducer} from '../lib/dashboard-context';import {DIAGNOSIS_CATALOG,REASON_CATALOG} from '../lib/clinical-catalog';
const patient=initialState.patients[0],doctor=initialState.members.find(m=>m.id===initialState.signedInId)!;const diagnosis=DIAGNOSIS_CATALOG.find(d=>d.label==='Migraine')!;const motif=REASON_CATALOG.find(d=>d.label==='Palpitations')!;
const pathology={id:'test-pathology',diagnosisId:diagnosis.id,name:diagnosis.label,events:[{id:'ev',date:'2026-12-10',time:'09:00',kind:'diagnosed' as const,note:'',doctorId:doctor.id}]};
const add=(entry:typeof pathology)=>({type:'pathologyAdd' as const,patientId:patient.id,pathology:entry});
assert.strictEqual(reducer(initialState,add({...pathology,diagnosisId:motif.id,name:motif.label})),initialState);assert.strictEqual(reducer(initialState,add({...pathology,name:'faux'})),initialState);
const next=reducer(initialState,add(pathology));assert(next.patients.find(p=>p.id===patient.id)?.pathologies?.some(x=>x.diagnosisId===diagnosis.id));assert.strictEqual(reducer(next,add({...pathology,id:'test-again'})),next);
assert.strictEqual(reducer(initialState,add({...pathology,diagnosisId:'DIA-0005',name:'Diabète de type 2'})),initialState);
console.log('OK catalogue diagnostics, rejet motifs et doublons, conservation anciennes pathologies');
