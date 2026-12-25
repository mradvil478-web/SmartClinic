import assert from 'node:assert/strict';
import {initialState,reducer} from '../lib/dashboard-context';
import type {PermissionId} from '../lib/mock-data';
const treatment=initialState.treatments[0], prior=treatment.events.at(-1)!;
const doctor=initialState.members.find(m=>m.role==='doctor'&&!m.principal)!;
const nurse=initialState.members.find(m=>m.role==='nurse')!;
const actorState=(actor:typeof doctor,permissions:PermissionId[])=>({...initialState,recordId:treatment.patientId,signedInId:actor.id,members:initialState.members.map(m=>m.id===actor.id?{...m,permissions}:m)});
const action=(id:string)=>({type:'treatmentEvent' as const,id:treatment.id,event:{...prior,id:'audit-stop',kind:'stopped' as const,doctorId:id}});
for(const [actor,perms] of [[doctor,['records.view']], [doctor,['prescriptions.issue']], [nurse,['records.view','prescriptions.issue']]] as [typeof doctor,PermissionId[]][]) { const s=actorState(actor,perms);assert.strictEqual(reducer(s,action(actor.id)),s); }
const allowed=actorState(doctor,['records.view','prescriptions.issue']);const updated=reducer(allowed,action(doctor.id));assert.equal(updated.treatments.find(t=>t.id===treatment.id)!.events.length,treatment.events.length+1);
const wrongPatient={...allowed,recordId:initialState.patients.find(p=>p.id!==treatment.patientId)!.id};assert.strictEqual(reducer(wrongPatient,action(doctor.id)),wrongPatient);assert.strictEqual(reducer(allowed,action(nurse.id)),allowed);
const patient=initialState.patients.find(p=>!initialState.treatments.some(t=>t.patientId===p.id))!;const fileState={...allowed,recordId:patient.id};const fileAction={type:'treatmentFile' as const,treatment:{...treatment,id:'audit-file',patientId:patient.id,events:[{...prior,doctorId:doctor.id}]}};assert.equal(reducer(fileState,fileAction).treatments.length,initialState.treatments.length+1);const noIssue=actorState(doctor,['records.view']);assert.strictEqual(reducer({...noIssue,recordId:patient.id},fileAction).treatments,noIssue.treatments);console.log('OK permissions chroniques, identité et dossier actif');
const errorAction={type:'treatmentEvent' as const,id:treatment.id,event:{...prior,id:'audit-error',kind:'entered-in-error' as const,doctorId:doctor.id}};
for(const perms of [['records.view'],['prescriptions.issue']] as PermissionId[][]){const s=actorState(doctor,perms);assert.strictEqual(reducer(s,errorAction),s)}
const corrected=reducer(allowed,errorAction);const correctedTreatment=corrected.treatments.find(t=>t.id===treatment.id)!;assert.equal(correctedTreatment.events.at(-1)?.kind,'entered-in-error');assert.equal(correctedTreatment.events.length,treatment.events.length+1);assert.strictEqual(reducer(corrected,errorAction),corrected);assert.strictEqual(reducer(corrected,action(doctor.id)),corrected);console.log('OK autorisation et protection de la correction de saisie');
