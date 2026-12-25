"use client";


import { PatientReferenceAvatar } from "./PatientReferenceAvatar";

/* Visits marked done on the waiting board, with their scheduled times and record links. */
import { Modal } from "./Modal";

export function RecentlyOutDialog({
  visits,
  doctorName,
  roomOf,
  onOpenRecord,
  canOpenRecord,
  onClose,
}: {
  /** the visits the board has closed today, latest first */
  visits: { id: string; patientId: string; patient: string; doctorId: string; time?: string; walkIn?: boolean }[];
  doctorName: (id: string) => string;
  roomOf: (id: string) => string;
  canOpenRecord: (patient: string) => boolean;
  onOpenRecord: (patient: string) => void;
  onClose: () => void;
}) {
  const rows = [...visits].reverse();

  return (
    <Modal
      open
      sideDrawer
      containedScroll
      onClose={onClose}
      labelledBy="recently-out-title"
              title="Récemment sortis"
      subtitle="Passages clôturés dans cette session, y compris sans rendez-vous."
      footer={
        <>
          <span className="font-text text-meta leading-none tracking-[-0.01em] text-muted-foreground">
            {rows.length === 0
              ? "Aucune visite clôturée"
              : `${rows.length} ${rows.length === 1 ? "patient" : "patients"}`}
          </span>
          <button
            type="button"
            onClick={onClose}
            className="clinical-touch ml-auto min-h-[40px] rounded-full bg-navy px-[14px] py-[7px] font-text text-meta font-semibold text-white transition-[filter,transform] hover:brightness-125 active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy"
          >
            Fermer
          </button>
        </>
      }
    >
      <div className="px-[20px] py-[16px]">
        {rows.length === 0 ? (
          <p className="rounded-field bg-[#f7f9fb] px-[12px] py-[14px] font-text text-label leading-[1.45] tracking-[-0.01em] text-muted-foreground">
            Aucun patient n’a encore été indiqué comme sorti dans la salle d’attente.
          </p>
        ) : (
          <ul className="flex flex-col gap-[6px]">
            {rows.map((visit) => {
              return (
                <li
                  key={visit.id}
                  className="flex flex-wrap items-center gap-[9px] rounded-field bg-[#f7f9fb] px-[10px] py-[9px]"
                >
                  <PatientReferenceAvatar patientId={visit.patientId} name={visit.patient} size={24} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-text text-label font-semibold leading-none tracking-[-0.02em] text-[#050515]">
                      {visit.patient}
                    </span>
                    <span className="mt-[4px] block truncate font-text text-meta leading-none tracking-[-0.01em] text-muted-foreground">
                      {doctorName(visit.doctorId)} ·{" "}
                      {roomOf(visit.doctorId)}
                    </span>
                  </span>
                  <span className="shrink-0 text-right font-text text-meta leading-[1.35] tabular-nums text-muted-foreground">
                    <span className="block text-[#3f4652]">
                      {visit.time ? `Prévu à ${visit.time}` : "Sans rendez-vous"}
                    </span>
                  </span>
                  <span className="ml-[4px] flex shrink-0 items-center gap-[4px]">
                    <button
                      type="button"
                      onClick={() => onOpenRecord(visit.patientId)}
                      disabled={!canOpenRecord(visit.patientId)}
                      className="cursor-pointer rounded-full bg-white px-[8px] py-[4px] font-text text-meta font-semibold leading-none text-navy ring-inset ring-1 ring-[#e4e9f0] transition-colors hover:bg-[#eef2f7] disabled:cursor-not-allowed disabled:text-muted-foreground disabled:hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy"
                    >
                      Dossier patient
                    </button>
                  </span>
                </li>
              );
            })}
          </ul>
        )}

        <p className="mt-[10px] font-text text-meta leading-[1.45] tracking-[-0.01em] text-muted-foreground">
          Les passages sont présentés dans l’ordre inverse de leur arrivée, et non selon leur heure de sortie. Les horaires de rendez-vous affichés sont prévus, pas des heures de sortie. Données de démonstration limitées à cette session.
        </p>
      </div>
    </Modal>
  );
}
