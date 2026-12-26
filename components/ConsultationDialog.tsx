"use client";
import { patientFollowUpLabel } from "@/lib/patient-followups";
import { CircleAlert } from "lucide-react";
import { memberDisplayName } from "@/lib/member-display";
import { useDiscardChanges } from "./DiscardChangesDialog";


/* Starting a consultation from the dossier: what the visit is for and with whom. The reason comes
   from the list of the doctor who will see the patient — each keeps their own — and falls back to
   the practice's list for a doctor who has not kept one. The record lists the visit at the top of
   the history, in consult, until it is closed elsewhere. */
import { useState } from "react";

import { type Member, type Patient } from "@/lib/mock-data";
import { specialtyReasonOptions } from "@/lib/clinical-catalog";
import { DEMO_STAT_VISITS } from "@/lib/demo-statistics";
import { frequentReasons, reasonKey } from "@/lib/frequent-reasons";
import { useDashboard, preconsultReasonFor } from "@/lib/dashboard-context";
import { VITAL_FIELDS } from "@/lib/vitals";
import { Combobox } from "./Combobox";
import { Modal } from "./Modal";

export function ConsultationDialog({
  patient,
  doctors,
  defaultDoctorId,
  onClose,
  onSubmit,
}: {
  patient: Patient;
  /** the doctors of the clinic, as the picker lists them */
  doctors: Member[];
  /** the doctor who follows the patient, when one is set */
  defaultDoctorId?: string;
  onClose: () => void;
  onSubmit: (reason: string, doctorId: string) => void;
}) {
  const { state, can, preconsultOf, preconsultRead, preconsultTaker } =
    useDashboard();
  const loggedInDoctor = doctors.find(
    (member) => member.id === state.signedInId,
  );
  const initialReason = can("preconsult.view") ? preconsultReasonFor(state, patient.id, loggedInDoctor?.id ?? defaultDoctorId ?? doctors[0]?.id) : "";
  const [reason, setReason] = useState(initialReason);
  const [reasonQuery, setReasonQuery] = useState("");
  const { requestClose, dialog: discardDialog } = useDiscardChanges(Boolean(reason !== initialReason || reasonQuery), onClose);
  const doctorId =
    loggedInDoctor?.id ?? defaultDoctorId ?? doctors[0]?.id ?? "";
  const [error, setError] = useState("");
  /* what the nurse took in the waiting room: the visit starts from these numbers, not from empty */
  const preconsult = can("preconsult.view") ? preconsultOf(patient.id) : undefined;
  const taken = preconsult ? preconsultRead(preconsult) : null;
  const taker = preconsult ? preconsultTaker(preconsult) : undefined;

  /* the doctor's own reasons; the practice's list stands in when theirs is empty */
  const doctor = doctors.find((member) => member.id === doctorId);
  const own = state.doctorLists[doctorId]?.reasons ?? [];
  const rankedReasons = frequentReasons(doctorId, state.consults, DEMO_STAT_VISITS);
  const ranking = new Map(rankedReasons.map((item, index) => [reasonKey(item.name), { ...item, index }]));
  const catalogReasons = specialtyReasonOptions(doctor?.unit, own)
    .map((item, index) => ({ item, index, stat: ranking.get(reasonKey(item.label)) }))
    .sort((a, b) => (a.stat?.index ?? Number.MAX_SAFE_INTEGER) - (b.stat?.index ?? Number.MAX_SAFE_INTEGER) || a.index - b.index)
    .map(({item, stat}) => stat ? { ...item, note: `Fréquent · ${stat.demo} exemple${stat.demo === 1 ? "" : "s"} fictif${stat.demo === 1 ? "" : "s"} · ${stat.session} en session` } : item);
  const reasons = initialReason && !catalogReasons.some(item => item.id === initialReason)
    ? [{ id: initialReason, label: initialReason, meta: "Motif transmis depuis la préconsultation ou l’arrivée" }, ...catalogReasons]
    : catalogReasons;
  const listLabel = `la spécialité ${doctor?.unit || "non renseignée"}`;

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!reason) {
      setError("Sélectionnez un motif de consultation dans la liste.");
      document.getElementById("consultation-reason")?.focus();
      return;
    }
    onSubmit(reason.trim(), doctorId);
  };

  return (
    <><Modal
      open
      onClose={requestClose}
      onSubmit={submit}
      labelledBy="consultation-title"
      title="Nouvelle consultation"
      subtitle={`${patient.name}${can("records.view") ? ` · ${patientFollowUpLabel(patient, true)}` : ""} · aujourd’hui`}
      footer={
        <div className="flex w-full flex-col gap-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={requestClose}
            className="clinical-touch min-h-[40px] cursor-pointer rounded-full bg-secondary px-[12px] py-[7px] font-text text-label font-semibold leading-none text-navy transition-colors hover:bg-secondary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy"
          >
            Annuler
          </button>
          <button
            type="submit"
            disabled={!reason.trim() || !doctorId}
            className="disabled:cursor-not-allowed disabled:opacity-50 clinical-touch min-h-[40px] cursor-pointer rounded-full bg-navy px-[14px] py-[7px] font-text text-label font-semibold leading-none text-[#f5fdff] transition-[filter,transform] hover:brightness-125 active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0b1020]"
          >
            Démarrer la consultation
          </button>
        </div>
      }
    >
      <div className="flex flex-col gap-[12px] px-[20px] py-[16px]">
        {/* the doctor finds the pre-consultation here — before the reason, before the visit */}
        {preconsult && taken ? (
          <div
            role="group"
            aria-label="Préconsultation"
            className="rounded-[9px] bg-[#f7f9fb] px-[12px] py-[10px] ring-inset ring-1 ring-[#eef2f7]"
          >
            <div className="flex flex-wrap items-center gap-x-[6px] gap-y-[4px]">
              <span className="rounded-full bg-white px-[7px] py-[3px] font-text text-meta font-semibold uppercase leading-none tracking-[0.05em] text-[#5c626b] ring-inset ring-1 ring-[#e4e9f0]">
                Préconsultation
              </span>
              <span className="font-text text-meta leading-none tabular-nums tracking-[-0.01em] text-muted-foreground">
                {preconsult.at} · {taker ? memberDisplayName(taker, state.signedInId) : "Membre non identifié"}
              </span>
              {taken.out.length > 0 && (
                <span className="rounded-full bg-[#fdf0ee] px-[7px] py-[3px] font-text text-meta font-semibold leading-none text-destructive">
                  {taken.out.length} hors des plages de référence
                </span>
              )}
            </div>
            <p className="mt-[7px] flex flex-wrap items-center gap-x-[7px] gap-y-[3px] font-text text-meta leading-none tabular-nums tracking-[-0.01em]">
              {VITAL_FIELDS.filter((vital) =>
                (preconsult.vitals[vital.key] ?? "").trim(),
              ).map((vital) => {
                const read = taken.readings[vital.key];
                const out = read.level === "warning" || read.level === "danger";
                return (
                  <span key={vital.key} className={out ? "font-semibold text-destructive" : "text-[#5c626b]"}>
                    {vital.label} : {preconsult.vitals[vital.key]} {vital.unit}{out && <> <CircleAlert role="img" aria-label="Hors plage de démonstration" className="inline-block size-[14px] align-[-2px]" strokeWidth={2} /></>}
                  </span>
                );
              })}
            </p>
            {!taken.referenceAvailable && <p className="mt-2 text-meta text-ink-soft">Références indisponibles pour cette mesure.</p>}
            {preconsult.note && (
              <p className="mt-[6px] border-t border-[#e9edf3] pt-[6px] font-text text-meta leading-[1.45] tracking-[-0.01em] text-muted-foreground">
                “{preconsult.note}”
              </p>
            )}
          </div>
        ) : (
          <p className="rounded-[9px] bg-[#f7f9fb] px-[12px] py-[9px] font-text text-meta leading-[1.45] tracking-[-0.01em] text-muted-foreground">
            Aucune constante n’a encore été saisie. La consultation s’ouvrira avec des champs vides ; l’équipe soignante peut renseigner les constantes depuis le tableau de la salle d’attente.
          </p>
        )}

        <Combobox
          id="consultation-reason"
          label="Motif de consultation"
          required
          value={reason}
          options={reasons}
          onChange={(next) => {
            setReasonQuery("");
            setReason(next);
            setError("");
          }}
          onInputEdit={(query) => { setReasonQuery(query); setReason(""); }}
          placeholder="Rechercher dans la liste"
          emptyLabel="Aucun motif correspondant"
          autoFocus
          invalid={Boolean(error)}
          preserveQueryOnDismiss
          openOnFocus={false}
          overlay
          hint={
            <span
              id="consultation-error"
              className={error ? "text-destructive" : undefined}
            >
              {error ||
                (reason
                  ? reason === initialReason ? `“${reason}” · motif proposé, à confirmer` : `“${reason}” · ${listLabel}`
                  : catalogReasons.length ? `Choisissez dans ${listLabel} — ${catalogReasons.length} motifs disponibles.` : "Aucun motif du référentiel disponible pour cette spécialité. Vérifiez la spécialité du médecin et le catalogue clinique.")}
            </span>
          }
        />

      </div>
    </Modal>{discardDialog}</>
  );
}
