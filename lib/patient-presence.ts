/** En attente signifie arrivé, non appelé, non sorti et non retiré dans cette session. */
export function isPatientWaiting(state: { queueChecked: { id: string; patientId: string }[]; queueCalled: string[]; queueDone: string[]; queueCancelled: string[] }, patientId?: string): boolean {
  return !!patientId && state.queueChecked.some(entry => entry.patientId === patientId && !state.queueCalled.includes(entry.id) && !state.queueDone.includes(entry.id) && !state.queueCancelled.includes(entry.id));
}
