import assert from "node:assert/strict";
import { initialState, reducer } from "../lib/dashboard-context";
import { permissionsOf } from "../lib/mock-data";
import { NO_VITALS } from "../lib/vitals";
import type { PermissionId } from '../lib/mock-data';

const principal = initialState.members.find(member => member.principal)!;
const doctor = initialState.members.find(member => member.role === "doctor" && !member.principal)!;
const nurse = initialState.members.find(member => member.role === "nurse")!;
const patient = initialState.patients.find(member => !member.archived)!;
const recordedAt = "2026-12-17T09:00:00.000Z";
const sheet = { patient: patient.name, patientId: patient.id, byId: nurse.id, at: "09:00", recordedAt, vitals: NO_VITALS, note: "Note clinique privée" };
const base = { ...initialState, preconsults: { [patient.id]: sheet }, signedInId: doctor.id };
const withPermissions = (permissions: PermissionId[]) => ({ ...base, members: base.members.map(member => member.id === doctor.id ? { ...member, permissions } : member) });

assert(permissionsOf(doctor).includes("preconsult.view"));
assert(permissionsOf(doctor).includes("preconsult.take"));
assert(permissionsOf(nurse).includes("preconsult.view"));
assert(permissionsOf(nurse).includes("preconsult.take"));
assert(!permissionsOf({ ...doctor, permissions: ["preconsult.take"] }).includes("preconsult.take"), "take must depend on view");

const recordViewOnly = withPermissions(["records.view", "records.edit"]);
assert.strictEqual(reducer(recordViewOnly, { type: "preconsult", patient: patient.id }), recordViewOnly, "records.view alone must not open the preconsultation");
const viewOnly = withPermissions(["preconsult.view"]);
const opened = reducer(viewOnly, { type: "preconsult", patient: patient.id });
assert.equal(opened.preconsultId, patient.id);
const save = { type: "preconsultSave" as const, patientId: patient.id, recordedAt, vitals: { ...NO_VITALS, pulse: "72" }, note: "Tentative non autorisée", reason: "" };
const viewOnlyOpened = { ...opened, signedInId: doctor.id };
assert.strictEqual(reducer(viewOnlyOpened, save), viewOnlyOpened, "view permission must not allow writing");
const noSheet = { ...viewOnly, preconsults: {} };
assert.strictEqual(reducer(noSheet, { type: "preconsult", patient: patient.id }), noSheet, "view-only users can open only an existing sheet");
const noView = withPermissions(["records.view", "records.edit"]);
const noViewOpened = { ...noView, preconsultId: patient.id };
assert.strictEqual(reducer(noViewOpened, save), noViewOpened, "direct save action must be rejected without take permission");
const take = withPermissions(["preconsult.view", "preconsult.take"]);
const takeOpen = reducer(take, { type: "preconsult", patient: patient.id });
const saved = reducer(takeOpen, save);
assert.equal(saved.preconsults[patient.id].note, "Tentative non autorisée");

const deniedNurse = { ...base, signedInId: nurse.id, members: base.members.map(member => member.id === nurse.id ? { ...member, permissions: ["preconsult.view", "preconsult.take"] as PermissionId[] } : member) };
assert.strictEqual(reducer(deniedNurse, save), deniedNurse, "a nurse cannot save against a sheet that is not open for the current actor");
const assignedByPrincipal = reducer(initialState, { type: "setPermissions", id: doctor.id, permissions: ["preconsult.take"], at: recordedAt });
assert.deepEqual(assignedByPrincipal.members.find(member => member.id === doctor.id)?.permissions, [] , "take without view is invalid");

console.log("OK préconsultation : consultation séparée de la saisie, dossier seul non suffisant, contrôles du reducer");
