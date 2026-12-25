/** Classification administrative : ni motif clinique, ni triage médical. */
export const APPOINTMENT_TYPES = [
  { id: 'unspecified', label: 'Non renseigné' },
  { id: 'first', label: 'Première consultation' },
  { id: 'followup', label: 'Consultation de suivi' },
  { id: 'renewal', label: 'Renouvellement d’ordonnance' },
  { id: 'results', label: 'Résultats d’examens' },
  { id: 'procedure', label: 'Acte ou soin programmé' },
  { id: 'other', label: 'Autre' },
] as const;
export type AppointmentType = typeof APPOINTMENT_TYPES[number]['id'];
export type AppointmentPriority = 'normal' | 'urgent';
/** Session-only presentation metadata, not a verified audit log. */
export type AppointmentBooking = { slotId: string; patientId: string; doctorId: string; appointmentType?: AppointmentType; priority?: AppointmentPriority; durationMinutes?: number; demoSeed?: boolean; demoOutcome?: { slotId: string; patientId: string; doctorId: string; scheduledAt: string; completedAt: string } };
/** Retained only in the current demo session. */
export type CancelledAppointment = { booking: AppointmentBooking; cancelledAt?: string; cancelledBy?: string; id: string };
export const appointmentTypeLabel = (id?: AppointmentType) => APPOINTMENT_TYPES.find(item => item.id === id)?.label ?? 'Non renseigné';
export const isAppointmentType = (id: unknown): id is AppointmentType => APPOINTMENT_TYPES.some(item => item.id === id);
export const isAppointmentPriority = (id: unknown): id is AppointmentPriority => id === 'normal' || id === 'urgent';
