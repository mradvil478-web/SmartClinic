import { permissionsOf } from "../team";
import type { Consult, State } from "../dashboard-model";
import type { Member } from "../mock-data";

/** Ce que chaque tranche du réducteur reçoit : l’état, l’auteur et les gardes partagées. */
export type ReducerContext = {
  state: State;
  actor?: Member;
  /** La consultation ouverte, si l’auteur peut la modifier. */
  editableConsult: (id: string) => Consult | undefined;
  /** La même consultation, si l’auteur peut en plus prescrire. */
  canPrescribe: (id: string) => Consult | undefined | false;
};

export function reduceContext(state: State): ReducerContext {
  const actor = state.members.find((member) => member.id === state.signedInId);
  const mayEdit = Boolean(actor && !actor.archived && permissionsOf(actor).includes("records.view") && permissionsOf(actor).includes("records.edit"));
  const editableConsult = (id: string) => {
    const consult = state.consults.find(item => item.id === id);
    return actor?.role === "doctor" && mayEdit && consult && consult.doctorId === actor.id && state.consultId === consult.id && !consult.finishedAt ? consult : undefined;
  };
  const canPrescribe = (id: string) => {
    const consult = editableConsult(id);
    return consult && actor && permissionsOf(actor).includes("prescriptions.issue") ? consult : false;
  };
  return { state, actor, editableConsult, canPrescribe };
}
