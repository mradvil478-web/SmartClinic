import type { Member } from './mock-data';

/** Préselection en création uniquement : aucun médecin n’est déduit pour un autre profil. */
export function initialReferringDoctor(members: Member[], signedInId: string | null): string {
  return members.find(member => member.id === signedInId && member.role === 'doctor' && !member.archived)?.id ?? '';
}
