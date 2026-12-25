import type { Pathology, PathologyEvent } from './mock-data';
import type { ClinicalStatus } from './pathology-status';

/** Scénarios fictifs, utilisés uniquement pour initialiser les dossiers de démonstration. */
type StatusEvent = { date: string; status: ClinicalStatus; note: string };
type Scenario = { patientId: string; id: string; diagnosisId: string; name: string; doctorId: string; diagnosisDate: string; diagnosisNote: string; statuses: StatusEvent[] };
const scenarios: Scenario[] = [
  { patientId:'p-1', id:'seed-psoriasis', diagnosisId:'DIA-0025', name:'Psoriasis', doctorId:'m-1', diagnosisDate:'2021-04-12', diagnosisNote:'Diagnostic dermatologique consigné.', statuses:[
    {date:'2026-05-14',status:'remission',note:'Absence actuelle de lésions visibles ; surveillance maintenue.'},
  ]},
  { patientId:'p-1', id:'seed-cystite', diagnosisId:'DIA-0058', name:'Cystite', doctorId:'m-1', diagnosisDate:'2023-03-10', diagnosisNote:'Premier épisode documenté.', statuses:[
    {date:'2023-03-24',status:'resolved',note:'Épisode initial résolu.'},
    {date:'2026-09-15',status:'recurrence',note:'Nouvel épisode documenté après résolution du précédent.'},
  ]},
  { patientId:'p-2', id:'seed-otite', diagnosisId:'DIA-0054', name:'Otite moyenne', doctorId:'m-1', diagnosisDate:'2020-01-08', diagnosisNote:'Épisode ancien documenté.', statuses:[
    {date:'2020-02-05',status:'inactive',note:'Aucun signe rapporté lors du dernier contrôle ; précision sur la résolution non disponible.'},
  ]},
  { patientId:'p-4', id:'seed-migraine', diagnosisId:'DIA-0013', name:'Migraine', doctorId:'m-1', diagnosisDate:'2023-02-10', diagnosisNote:'Diagnostic posé après épisodes répétés.', statuses:[
    {date:'2024-04-18',status:'remission',note:'Absence de crise rapportée au contrôle.'},
    {date:'2026-09-01',status:'relapse',note:'Retour des crises après une période de rémission ; deux crises par mois rapportées.'},
  ]},
  { patientId:'p-8', id:'seed-anemie', diagnosisId:'DIA-0023', name:'Anémie ferriprive', doctorId:'m-1', diagnosisDate:'2025-11-10', diagnosisNote:'Carence martiale documentée ; suivi biologique prévu.', statuses:[
    {date:'2026-09-15',status:'active',note:'Suivi en cours.'},
  ]},
  { patientId:'p-9', id:'seed-hypothyroidie', diagnosisId:'DIA-0006', name:'Hypothyroïdie', doctorId:'m-1', diagnosisDate:'2019-07-18', diagnosisNote:'Hypothyroïdie suivie en consultation.', statuses:[
    {date:'2026-09-14',status:'active',note:'Pathologie suivie ; TSH contrôlée sous traitement.'},
  ]},
  { patientId:'p-12', id:'seed-gastrite', diagnosisId:'DIA-0022', name:'Gastrite', doctorId:'m-1', diagnosisDate:'2023-03-10', diagnosisNote:'Diagnostic ancien rapporté au dossier.', statuses:[
    {date:'2026-09-10',status:'unknown',note:'Statut actuel non documenté ; à réévaluer.'},
  ]},
  { patientId:'p-14', id:'seed-psoriasis-p14', diagnosisId:'DIA-0025', name:'Psoriasis', doctorId:'m-2', diagnosisDate:'2025-07-10', diagnosisNote:'Psoriasis en plaques documenté.', statuses:[
    {date:'2026-09-17',status:'active',note:'Suivi dermatologique en cours.'},
  ]},
];

export function demoPathologiesByPatient(): Record<string, Pathology[]> {
  const result: Record<string, Pathology[]> = {};
  for (const item of scenarios) {
    const diagnosed: PathologyEvent = { id:`${item.id}-diagnosis`, date:item.diagnosisDate, time:'09:00', kind:'diagnosed', note:item.diagnosisNote, doctorId:item.doctorId };
    const statuses: PathologyEvent[] = item.statuses.map((step,index) => ({ id:`${item.id}-status-${index}`, date:step.date, time:'09:00', kind:'status-changed', clinicalStatus:step.status, note:step.note, doctorId:item.doctorId }));
    (result[item.patientId] ??= []).push({id:item.id, diagnosisId:item.diagnosisId, name:item.name, events:[diagnosed,...statuses]});
  }
  return result;
}
