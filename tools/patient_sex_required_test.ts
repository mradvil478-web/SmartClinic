import assert from 'node:assert/strict';
import {initialState,reducer} from '../lib/dashboard-context';
const state={...initialState,patientDialogOpen:true};
const patient={name:'Patient Exemple',condition:'Non renseigné',age:35,nextVisit:'Non planifié',status:'new' as const,born:'1990-06-15'};
assert.equal(reducer(state,{type:'addPatient',patient}).patients.length,state.patients.length);
assert.equal(reducer(state,{type:'addPatient',patient:{...patient,sex:'Invalide'}}).patients.length,state.patients.length);
assert.strictEqual(reducer(state,{type:'addPatient',patient:{...patient,sex:'Autre'}}),state);
for(const sex of ['Femme','Homme']){const next=reducer(state,{type:'addPatient',patient:{...patient,sex}});assert.equal(next.patients.length,state.patients.length+1);assert.equal(next.patients[0].sex,sex);assert.match(next.patients[0].mrn,/^PAT-\d{4}-\d{4,}$/);assert(!state.patients.some(p=>p.mrn===next.patients[0].mrn));assert(!state.patients.some(p=>p.id===next.patients[0].id));assert.equal(next.patients[0].id,reducer(state,{type:'addPatient',patient:{...patient,sex}}).patients[0].id)}
console.log('OK validation du sexe dans le traitement de session');

const sparse={...state,patients:state.patients.slice(-1)};
const first=reducer(sparse,{type:'addPatient',patient:{...patient,sex:'Femme'}});
assert.equal(first.patients[0].id,'p-25');
assert(first.patients[0].mrn.endsWith('-0183'));
const second=reducer({...first,patientDialogOpen:true},{type:'addPatient',patient:{...patient,sex:'Femme'}});
assert.notEqual(first.patients[0].id,second.patients[0].id);

const withOptional=reducer(state,{type:'addPatient',patient:{...patient,sex:'Femme',blood:'AB+',doctorId:state.members.find(m=>m.role==='doctor'&&!m.archived)!.id}});
assert.equal(withOptional.patients[0].blood,'AB+');
assert(withOptional.patients[0].doctorId);
assert.strictEqual(reducer(state,{type:'addPatient',patient:{...patient,sex:'Femme',blood:'invalide'}}),state);
assert.strictEqual(reducer(state,{type:'addPatient',patient:{...patient,sex:'Femme',doctorId:'inconnu'}}),state);
const nurse=state.members.find(m=>m.role==='nurse')!;
assert.strictEqual(reducer(state,{type:'addPatient',patient:{...patient,sex:'Femme',doctorId:nurse.id}}),state);
