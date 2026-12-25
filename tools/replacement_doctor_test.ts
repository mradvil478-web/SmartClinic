import assert from "node:assert/strict";
import { initialState, reducer } from "../lib/dashboard-context";
import { permissionsOf } from "../lib/mock-data";
import type { PermissionId } from '../lib/mock-data';

const principal = initialState.members.find(member => member.principal)!;
const holder = initialState.members.find(member => member.role === "doctor" && member.id !== principal.id && !member.archived)!;
const candidate = {
  name: "Docteur Remplaçant",
  role: "doctor" as const,
  unit: holder.unit,
  ordre: "16/99999",
  email: "remplacant@example.dz",
  phone: "0550123456",
  status: "on-shift" as const,
  since: "2026",
  replacementForDoctorId: ` ${holder.id} `,
  principal: true,
  permissions: ["team.manage", "settings.manage"] as PermissionId[],
};
const createdState = reducer(initialState, { type: "addMember", member: candidate });
const replacement = createdState.members.find(member => member.email === candidate.email)!;
assert(replacement, "the principal can add a replacement doctor");
assert.equal(replacement.replacementForDoctorId, holder.id, "the replacement link is normalized");
assert.equal(replacement.principal, false, "a replacement cannot inherit principal status");
assert.equal(replacement.permissions, undefined, "new replacement doctors use normal role defaults, not inherited custom permissions");
assert.deepEqual(permissionsOf(replacement), permissionsOf({ ...replacement, permissions: undefined }), "replacement permissions match ordinary doctor defaults");
assert(permissionsOf(replacement).includes("records.edit"), "the replacement retains ordinary clinical permissions");
assert(!permissionsOf(replacement).includes("team.manage"), "the replacement does not receive team administration");
assert(!permissionsOf(replacement).includes("settings.manage"), "the replacement does not receive cabinet administration");

const duplicateEmail = reducer(createdState, { type: "addMember", member: { ...candidate, email: holder.email.toUpperCase() } });
assert.equal(duplicateEmail.members.filter(member => member.email.toLowerCase() === holder.email.toLowerCase()).length, 1, "the reducer enforces case-insensitive email uniqueness");
assert.match(duplicateEmail.toast?.text ?? "", /unicité/);
const invalidContact = reducer(initialState, { type: "addMember", member: { ...candidate, email: "not-an-email", phone: "123" } });
assert.equal(invalidContact.members.some(member => member.email === "not-an-email"), false, "the reducer rejects malformed contact details");

const rejectedSelfLink = reducer(createdState, {
  type: "editMember",
  id: replacement.id,
  name: replacement.name,
  unit: replacement.unit,
  email: replacement.email,
  phone: replacement.phone,
  ordre: replacement.ordre,
  replacementForDoctorId: replacement.id,
});
assert.equal(rejectedSelfLink.members.find(member => member.id === replacement.id)?.replacementForDoctorId, holder.id, "a doctor cannot replace themself");
assert.match(rejectedSelfLink.toast?.text ?? "", /autre médecin actif/);

const archivedHolderState = { ...initialState, members: initialState.members.map(member => member.id === holder.id ? { ...member, archived: true } : member) };
const rejectedArchivedTarget = reducer(archivedHolderState, { type: "addMember", member: { ...candidate, email: "remplacant2@example.dz" } });
assert.equal(rejectedArchivedTarget.members.some(member => member.email === "remplacant2@example.dz"), false, "new replacements cannot be linked to an archived doctor");

const nonPrincipalState = { ...initialState, signedInId: holder.id };
const rejectedByStaff = reducer(nonPrincipalState, { type: "addMember", member: { ...candidate, email: "remplacant3@example.dz" } });
assert.equal(rejectedByStaff.members.some(member => member.email === "remplacant3@example.dz"), false, "a non-principal cannot add a replacement");

console.log("OK attribution du médecin remplaçant, droits cliniques ordinaires et séparation des droits administratifs");
