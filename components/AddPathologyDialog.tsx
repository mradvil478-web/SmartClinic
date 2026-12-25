"use client";
/* Recording a pathology opens a timeline, not a line: the day it was diagnosed, what was found,
   and who found it — treatments and cures are written onto that timeline afterwards, from the
   history page. The record's card only has room for the active names, so the button opens this:
   a name with the common ones to pick from, what was found, and the day. A pathology already on
   the file is refused by name, cured or not — the history is one list, never two of the same. */

import { useEffect, useId, useState } from "react";

import { useDiscardChanges } from "./DiscardChangesDialog";
import { useDashboard } from "@/lib/dashboard-context";
import { type Pathology } from "@/lib/mock-data";
import { clinicalClock } from "@/lib/clinical-clock";
import { Field, Modal } from "./Modal";
import { DatePicker } from "./DatePicker";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Combobox } from "./Combobox";
import { DIAGNOSIS_CATALOG } from "@/lib/clinical-catalog";
import { normalizeSearchTerm } from "@/lib/search-normalization";
import { frequentDiagnoses } from "@/lib/frequent-diagnoses";
import { DEMO_STAT_VISITS } from "@/lib/demo-statistics";


/**
 * The record's Record-a-pathology button, opened: the name, what was found and the day, filed
 * as diagnosed by whoever is at the desk.
 */
export function AddPathologyDialog({
  open,
  onClose,
  patientId,
  patientName,
  taken,
}: {
  open: boolean;
  onClose: () => void;
  patientId: string;
  patientName: string;
  /** what is already on the history, by name — cured ones included */
  taken: Pathology[];
}) {
  const { state, dispatch } = useDashboard();
  const me = state.members.find((member) => member.id === state.signedInId);
  const id = useId();
  const [diagnosisId, setDiagnosisId] = useState("");
  const [query, setQuery] = useState("");
  const [note, setNote] = useState("");
  const [day, setDay] = useState("");
  const [problem, setProblem] = useState("");

  const { requestClose, dialog: discardDialog } = useDiscardChanges(open && Boolean(diagnosisId || query.trim() || note || Boolean(day)), onClose);

  useEffect(() => {
    if (!open) return;
    setDiagnosisId("");
    setQuery("");
    setNote("");
    setDay("");
    setProblem("");
  }, [open]);

  const selected = DIAGNOSIS_CATALOG.find(item => item.id === diagnosisId);
  const name = selected?.label ?? "";
  const duplicate = selected && taken.some(item => item.diagnosisId === selected.id || normalizeSearchTerm(item.name) === normalizeSearchTerm(selected.label));
  const frequent = me?.role === "doctor" ? frequentDiagnoses(me.id, state.consults, DEMO_STAT_VISITS).filter(row => DIAGNOSIS_CATALOG.some(item => item.id === row.id)).slice(0, 10) : [];
  const options = DIAGNOSIS_CATALOG.map(item => ({ id: item.id, label: item.label, meta: item.group, keywords: [item.id, ...item.synonyms].join(" ") }));
  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!selected) {
      setProblem("Sélectionnez un diagnostic dans le catalogue.");
      document.getElementById("pathology-name")?.focus();
      return;
    }
    if (duplicate) {
      setProblem(`${name} figure déjà dans l’historique du patient.`);
      document.getElementById("pathology-name")?.focus();
      return;
    }
    /* a pathology is diagnosed on a day that has happened */
    if (day && day > clinicalClock().date) {
      setProblem("La date du diagnostic ne peut pas être dans le futur.");
      return;
    }
    const pathology: Pathology = {
      id: `pa-new-${crypto.randomUUID()}`,
      name: selected.label,
      diagnosisId: selected.id,
      events: [
        {
          id: `pe-new-${crypto.randomUUID()}`,
          date: day || clinicalClock().date,
          time: day ? "" : clinicalClock().time,
          clinicalDateUnknown: !day,
          kind: "diagnosed",
          note: note.trim() || "Précisions non renseignées",
          doctorId: me?.id ?? "",
        },
      ],
    };
    dispatch({ type: "pathologyAdd", patientId, pathology });
    onClose();
  };

  return (
    <><Modal
      open={open}
      touchClose
      containedScroll
      allowPopovers
      onClose={requestClose}
      onSubmit={submit}
      labelledBy={`${id}-title`}
      title="Ajouter une pathologie"
      subtitle={`Ajoutez un diagnostic à l’historique médical de ${patientName}.`}
      footer={
        <>
          <div className="ml-auto flex w-full flex-col gap-[8px] sm:w-auto sm:flex-row sm:items-center">
            <Button variant="ghost" size={null}
              type="button"
              onClick={requestClose}
              className="clinical-touch min-h-[40px] cursor-pointer rounded-full px-[14px] font-text text-[13px] font-semibold leading-none text-[#5c626b] transition-colors hover:bg-[#f1f4f8] hover:text-[#232c44] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44]"
            >
              Annuler
            </Button>
            <Button size={null}
              type="submit"
              className="clinical-touch min-h-[40px] cursor-pointer rounded-full bg-navy px-[16px] font-text text-[13px] font-semibold leading-none text-[#f5fdff] transition-[filter,transform] hover:brightness-125 active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0b1020]"
            >
              Enregistrer le diagnostic
            </Button>
          </div>
        </>
      }
    >
      <div className="grid grid-cols-1 gap-x-[12px] gap-y-[11px] px-[20px] py-[15px] sm:grid-cols-2">
        <div className="sm:col-span-2">
          <Combobox id="pathology-name" label="Pathologie" required autoFocus searchOnly initialOptionIds={frequent.map(row => row.id)} initialOptionsLabel="" value={diagnosisId} options={options} placeholder="Rechercher un diagnostic…" onInputEdit={setQuery} onChange={value => { setDiagnosisId(value); setQuery(""); setProblem(""); }} invalid={Boolean(problem)} hint={problem || undefined} />
          {taken.length > 0 && (
            <p className="mt-[7px] font-text text-[12px] leading-[1.4] tracking-[-0.01em] text-[#5c6571]">
              Déjà dans l’historique :{" "}
              <span className="font-semibold text-[#59626e]">
                {taken.map(item => item.name).join(", ")}
              </span>
              .
            </p>
          )}
        </div>

        <Field
          id="pathology-note"
          label="Éléments constatés · facultatif"
        >
          <Textarea
            id="pathology-note"
            name="note"
            rows={1}
            value={note}
            onChange={(event) => setNote(event.target.value)}
            placeholder="Préciser les éléments constatés"
            className="h-[40px] min-h-[40px] w-full resize-y rounded-[8px] border-[#75808f] bg-white px-[10px] py-2 font-text text-[16px] leading-[1.45] text-[#0b1020] focus-visible:border-[#232c44] focus-visible:ring-1 focus-visible:ring-[#232c44] sm:text-[14px]"
          />
        </Field>

        <Field id="pathology-day" label="Date du diagnostic · facultatif">
          <DatePicker id="pathology-day" name="day" label="la date du diagnostic" value={day} max={clinicalClock().date} onChange={setDay} />
        </Field>
      </div>
    </Modal>{discardDialog}</>
  );
}
