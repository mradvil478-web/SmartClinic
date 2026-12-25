"use client";
import { SearchSelect } from "./SearchSelect";
import { clinicalClock } from "@/lib/clinical-clock";
import { activePatientPathologies } from "@/lib/patient-followups";
import { medicineDisplayName, medicineFormDisplay } from "@/lib/medicine-display";
import { useDoctorProtocols, protocolSupply } from "@/lib/use-doctor-protocols";
import { prescriptionSupply } from "./PrescriptionHistoryLines";
import { personalMedicineName } from "@/lib/personal-medicine";
import { isActiveFileMedicine } from "@/lib/active-medicine-policy";
import { useMedicineFile } from "@/lib/use-medicine-file";
import { medicineSearchScore } from "@/lib/search-normalization";
import { frequentActiveMedicines, frequentPosologies } from "@/lib/frequent-medicines";
import { rankedPrescribedMedicines } from "@/lib/prescribing-management";
import { DEMO_STAT_VISITS } from "@/lib/demo-statistics";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { memberDisplayName } from "@/lib/member-display";
import { ArrowLeft, Check, ChevronsUpDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandInput, CommandItem, CommandList } from "@/components/ui/command";


import { PatientAvatar } from "./PatientAvatar";

/* "The treatment chronique": one long-running ordonnance, drawn as what it is — a timeline. The
   medicines that are running sit on the left with the form that starts another one; on the right
   every action ever taken on the treatment, oldest first, each with the day, the minute, the
   medicine, the dose that was written and the doctor who wrote it. A treatment being built by the
   button in the record is filed from here; one already on file takes another action as it happens. */

import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { Modal } from "./Modal";

import {
  allergiesOf,
  dashboard,
  CONTAINERS,
  fileOf,
  supplyLabel,
  type Container,
  type SupplyUnit,
  chronicLineKey,
  type ChronicEvent,
  type ChronicEventKind,
  type ChronicTreatment,
  type MedicationDirections,
} from "@/lib/mock-data";
import { ALLERGEN_KIND, CHRONIC_KIND, useDashboard } from "@/lib/dashboard-context";
import { casesFromExpressResults, consultBook } from "@/lib/learning";

const CONFIRM_BODY = "space-y-3 px-5 py-4 font-text text-[13px] leading-[1.45] text-[#232c44]";
const CONFIRM_SECONDARY = "clinical-touch min-h-[40px] rounded-full bg-[#f1f4f8] px-4 py-2 text-[13px] font-semibold text-[#232c44] hover:bg-[#e6ebf2] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44]";
const CONFIRM_PRIMARY = "clinical-touch min-h-[40px] rounded-full px-4 py-2 text-[13px] font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44]";
const CONFIRM_TEXTAREA = "min-h-[64px] w-full rounded-lg border border-[#75808f] bg-white px-3 py-2 font-text text-[16px] leading-[1.4] text-[#232c44] shadow-none focus-visible:border-[#232c44] focus-visible:ring-2 focus-visible:ring-[#232c44] sm:text-[13px]";

const CARD =
  "rounded-[10px] bg-[#f7f9fb] px-[14px] py-[12px] ring-inset ring-1 ring-[#eef2f7]";
const FIELD =
  "clinical-touch h-[40px] w-full rounded-[8px] border border-[#75808f] bg-white px-[9px] font-text text-[13px] leading-none text-[#0b1020] outline-none transition-colors focus:border-[#232c44] focus:ring-1 focus:ring-[#232c44]";
const HEADING =
  "font-text text-[12px] font-semibold uppercase leading-none tracking-[0.06em] text-[#5c6571]";
const LABEL =
  "font-text text-[12px] font-semibold uppercase leading-none tracking-[0.05em] text-[#5c6571]";

/** "2026-02-18" -> "18 Feb 2026" */
function dayLong(iso: string) {
  return new Date(`${iso}T00:00:00`).toLocaleDateString("fr-FR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

/** "2026-02-18" -> "18 Feb" */
function dayShort(iso: string) {
  return new Date(`${iso}T00:00:00`).toLocaleDateString("fr-FR", {
    day: "2-digit",
    month: "short",
  });
}

/** "09:05" -> "09:05" — the timeline keeps the 24-hour clock the app files times with. */
const clock = (time: string) => time;

type TreatmentSupply = NonNullable<ChronicEvent["supply"]>;

/** Affichage uniquement : les quantités et les valeurs historiques ambiguës ne sont pas converties. */
function displaySupply(value: string, supply?: Pick<TreatmentSupply, "mode">): string {
  const text = value.trim();
  if (!text || /^qsp\b/i.test(text)) return text;
  const duration = supply ? supply.mode === "duration" : /^\d+(?:[.,]\d+)?\s*(?:jours?|mois|semaines?|ans?|days?|months?|weeks?|years?)$/i.test(text);
  return duration ? `Qsp ${text}` : text;
}


/** A single amount with an explicitly chosen duration or packaging unit. */
function SupplyInput({ value, supply, onChange, label }: {
  value: string;
  supply?: TreatmentSupply;
  onChange: (value: string, supply?: TreatmentSupply) => void;
  label: string;
}) {
  const parsed = value.match(/^(\d+)\s*(jours?|days?|mois|months?)$/i);
  const knownUnit = supply && (supply.unit === "days" || supply.unit === "months" || Object.hasOwn(CONTAINERS, supply.unit)) ? supply.unit as SupplyUnit | Container : undefined;
  const [amount, setAmount] = useState(knownUnit && supply ? String(supply.amount) : (parsed?.[1] ?? ""));
  const [unit, setUnit] = useState<SupplyUnit | Container>(
    knownUnit ?? (parsed && /^(mois|months?)$/i.test(parsed[2]) ? "months" : "days"),
  );
  const [untouchedLegacy, setUntouchedLegacy] = useState(Boolean(value && !knownUnit && !parsed));
  const update = (nextAmount: string, nextUnit: SupplyUnit | Container) => {
    setAmount(nextAmount);
    setUnit(nextUnit);
    setUntouchedLegacy(false);
    if (!/^[1-9]\d*$/.test(nextAmount) || !Number.isSafeInteger(Number(nextAmount))) {
      onChange("");
      return;
    }
    const isDuration = nextUnit === "days" || nextUnit === "months";
    const mode = isDuration ? "duration" : "quantity";
    onChange(supplyLabel(mode, nextAmount, isDuration ? nextUnit : "days", isDuration ? undefined : nextUnit), {
      mode, amount: Number(nextAmount), unit: nextUnit,
    });
  };
  return (
    <div role="group" aria-label={`${label} : durée ou quantité`} className="flex min-w-0 flex-wrap items-end gap-x-3 gap-y-2">
      <label className="flex w-[150px] max-w-full flex-col gap-[4px]">
        <span className={LABEL}>Durée ou quantité</span>
        <input aria-label={`${label} durée ou quantité`} type="number" min="1" step="1" inputMode="numeric" value={amount} onChange={event => update(event.target.value, unit)} className={`${FIELD} clinical-touch !h-[40px] min-h-[40px] min-w-0 text-[16px] sm:text-[14px] w-[100px]`} />
      </label>
      <label className="flex w-[150px] max-w-full flex-col gap-[4px]">
        <span className={LABEL}>Unité</span>
        <SearchSelect aria-label={`${label} unité`} value={unit} onChange={event => update(amount, event.target.value as SupplyUnit | Container)} className="w-full">
          <optgroup label="Durée"><option value="days">Jour(s)</option><option value="months">Mois</option></optgroup>
          <optgroup label="Conditionnement">{Object.entries(CONTAINERS).map(([key, item]) => <option key={key} value={key}>{item.label}</option>)}</optgroup>
        </SearchSelect>
      </label>
      {untouchedLegacy && <p className="w-full text-[12px] leading-[1.4] text-[#5c6571]">Valeur enregistrée : {value}</p>}
    </div>
  );
}

let draftSeq = 0;

export function ChronicTreatmentWindow() {
  const medicineFile = useMedicineFile();
  const { state, dispatch, can, setTreatmentLeaveGuard } = useDashboard();

  /** "new" builds one from nothing; an id opens the treatment on file */
  const building = state.treatmentId === "new";
  const filed = state.treatments.find((item) => item.id === state.treatmentId);

  const patient =
    state.patients.find(
      (item) => item.id === (building ? state.recordId : filed?.patientId),
    ) ?? null;
  // Demo identity is the signed-in member; never substitute the patient's doctor.
  const doctor =
    state.members.find(
      (item) => item.id === state.signedInId && item.role === "doctor",
    ) ?? null;
  const mayEdit = !!doctor && !doctor.archived && can("prescriptions.issue") && can("records.view");

  /* a treatment being built lives here until it is filed; one on file is already in the state */
  const [draft, setDraft] = useState<ChronicEvent[]>([]);
  const [name, setName] = useState("");
  const [medicineOpen, setMedicineOpen] = useState(false);
  const [protocolMedicine, setProtocolMedicine] = useState<string | null>(null);
  const doctorProtocols = useDoctorProtocols(doctor?.id);
  const [medicineQuery, setMedicineQuery] = useState("");
  const [protocolNotice, setProtocolNotice] = useState("");
  const [posology, setPosology] = useState("");
  const [autoPosology, setAutoPosology] = useState(false);
  const [posologyChecked, setPosologyChecked] = useState(false);
  const posologyInput = useRef<HTMLInputElement>(null);
  const [followUp, setFollowUp] = useState("");
  const [duration, setDuration] = useState("");
  const [supply, setSupply] = useState<TreatmentSupply | undefined>();
  const [durationKey, setDurationKey] = useState(0);
  const [error, setError] = useState("");
  /* the line whose dose or course is being rewritten, and what the fields hold meanwhile */
  const [adjust, setAdjust] = useState<{
    lineId: string;
    posology: string;
    duration: string;
    supply?: TreatmentSupply;
  } | null>(null);
  const [adjustError, setAdjustError] = useState("");
  const [pendingChange, setPendingChange] = useState<{
    before: ChronicEvent;
    posology: string;
    duration: string;
    supply?: TreatmentSupply;
  } | null>(null);
  const [reactivateLine, setReactivateLine] = useState<ChronicEvent | null>(
    null,
  );
  const [reactivatePosology, setReactivatePosology] = useState("");
  const [reactivateDuration, setReactivateDuration] = useState("");
  const [reactivateSupply, setReactivateSupply] = useState<
    TreatmentSupply | undefined
  >();
  const [reactivateChecked, setReactivateChecked] = useState(false);
  const [reactivateError, setReactivateError] = useState("");
  const [errorLine, setErrorLine] = useState<ChronicEvent | null>(null);
  const [errorReason, setErrorReason] = useState("");
  const [stopLine, setStopLine] = useState<ChronicEvent | null>(null);
  const [stopReason, setStopReason] = useState("");
  const [confirmLeave, setConfirmLeave] = useState(false);
  const pendingLeave = useRef<(() => void) | null>(null);
  const leaveFocus = useRef<HTMLElement | null>(null);
  const requestLeave = useRef<(proceed: () => void) => boolean>(() => true);

  useEffect(() => {
    /* the window is a fresh one whenever another treatment is opened */
    setDraft([]);
    setError("");
    setName("");
    setMedicineOpen(false);
    setMedicineQuery("");
    setProtocolNotice("");
    setPosology("");
    setAutoPosology(false); setPosologyChecked(false);
    setFollowUp("");
    setDuration("");
    setSupply(undefined);
    setDurationKey((key) => key + 1);
    setAdjust(null);
    setAdjustError("");
    setPendingChange(null);
    setStopLine(null);
    setErrorLine(null);
    setErrorReason("");
    setReactivateLine(null);
    setReactivateError("");
    setReactivateChecked(false);
    setStopReason("");
  }, [state.treatmentId]);

  /* Escape closes the line being adjusted first, then the window itself */
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || document.querySelector('[role="dialog"], [role="alertdialog"]'))
        return;
      if (adjust) {
        const closeAdjust = () => { setAdjust(null); setAdjustError(""); };
        if (requestLeave.current(closeAdjust)) closeAdjust();
        return;
      }
      dispatch({ type: "treatment", id: null });
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [dispatch, adjust]);

  const events = filed ? filed.events : draft;
  const running = useMemo(() => {
    const last = new Map<string, ChronicEvent>();
    events.forEach((event) => last.set(chronicLineKey(event), event));
    return [...last.values()];
  }, [events]);
  const active = running.filter(
    (event) => event.kind !== "stopped" && event.kind !== "paused" && event.kind !== "entered-in-error",
  );
  const inactive = running.filter(
    (event) => event.kind === "stopped" || event.kind === "paused",
  );
  const invalidLineKeys = new Set(running.filter((item) => item.kind === "entered-in-error").map(chronicLineKey));
  const sorted = useMemo(
    () =>
      [...events].sort((a, b) =>
        `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`),
      ),
    [events],
  );

  const personalProducts = useMemo(() => state.personalMedicines.filter(item => item.doctorId === state.signedInId && !item.archived).map(item => ({id:item.id, name:personalMedicineName(item), brand:item.brand || item.dci, searchFields:[item.dci, "", item.dosage, item.form, item.packaging], meta:"Ajout personnel · non vérifié", container:undefined})), [state.personalMedicines, state.signedInId]);
  const medicineCatalog = useMemo(() => [...medicineFile.products, ...personalProducts], [medicineFile.products, personalProducts]);
  const availableMedicine = (id: string | undefined) => isActiveFileMedicine(id) || personalProducts.some(item => item.id === id);
  // Données personnelles de la session uniquement ; les exemples restent distincts.
  const sessionPrescriptionCases = useMemo(() => {
    if (!doctor) return [];
    const person = (id: string) => { const subject = state.patients.find(item => item.id === id); return { age: subject?.age ?? 0, sex: subject ? fileOf(subject).sex ?? "" : "" }; };
    const seedIds = new Set(dashboard.results.map(result => result.id));
    const finished = state.consults.filter(item => item.doctorId === doctor.id && !!item.finishedAt);
    return [...consultBook(finished, person, false, true), ...casesFromExpressResults(state.results.filter(result => !seedIds.has(result.id)), person, true)];
  }, [doctor, state.consults, state.patients, state.results]);
  const frequentMedicines = useMemo(() => doctor ? frequentActiveMedicines(sessionPrescriptionCases, doctor.id, medicineCatalog) : [], [doctor, sessionPrescriptionCases, medicineCatalog]);
  const selectedDiagnosisId = patient ? activePatientPathologies(patient).find(item => item.id === followUp)?.diagnosisId : undefined;
  const diagnosisMedicines = useMemo(() => {
    if (!doctor || !selectedDiagnosisId) return [];
    const products = new Map(medicineCatalog.map(product => [product.id, product]));
    return rankedPrescribedMedicines(sessionPrescriptionCases, doctor.id, selectedDiagnosisId).flatMap(row => {
      const product = products.get(row.id);
      return product ? [{ product, count: row.count }] : [];
    }).slice(0, 10);
  }, [doctor, selectedDiagnosisId, medicineCatalog, sessionPrescriptionCases]);
  const demoDiagnosisMedicines = useMemo(() => {
    if (!doctor || !selectedDiagnosisId) return [];
    const products = new Map(medicineCatalog.map(product => [product.id, product]));
    const visits = DEMO_STAT_VISITS.filter(visit => visit.doctorId === doctor.id);
    const cases = consultBook(visits, () => ({ age: 0, sex: "" }), false, true);
    return rankedPrescribedMedicines(cases, doctor.id, selectedDiagnosisId).flatMap(row => {
      const product = products.get(row.id);
      return product ? [{ product, count: row.count }] : [];
    }).slice(0, 10);
  }, [doctor, selectedDiagnosisId, medicineCatalog]);
  const generalMedicines = frequentMedicines.filter(({product}) => !diagnosisMedicines.some(item => item.product.id === product.id));
  const posologySuggestions = useMemo(() => doctor && medicineCatalog.some(item => item.id === name) ? frequentPosologies(sessionPrescriptionCases, doctor.id, name) : [], [doctor, medicineCatalog, name, sessionPrescriptionCases]);
  const selectManualMedicine = (id: string) => {
    if (id !== name) {
      setProtocolNotice(name && (posology || duration) ? "La posologie et la durée ou quantité ont été effacées après le changement de médicament. Vérifiez les nouvelles consignes." : "");
      const suggested = doctor ? frequentPosologies(sessionPrescriptionCases, doctor.id, id, 1)[0] : undefined;
      setPosology(suggested?.text ?? ""); setAutoPosology(!!suggested); setPosologyChecked(false);
      setDuration(""); setSupply(undefined); setDurationKey(key => key + 1);
    }
    setName(id); setMedicineOpen(false); setMedicineQuery("");
  };
  const selectMedicine = (id: string) => {
    if (doctorProtocols.some(item => item.medicineId === id && !!protocolSupply(item.supply))) { setProtocolMedicine(id); return; }
    selectManualMedicine(id);
  };
  const addProtocol = (id: string, index: number) => {
    const protocol = doctorProtocols[index];
    const seed = medicineCatalog.find(item => item.id === id);
    const parsed = protocol && protocolSupply(protocol.supply);
    const selectedPathology = patient && activePatientPathologies(patient).find(item => item.id === followUp);
    if (!mayEdit || !doctor || !patient || !seed || !availableMedicine(id) || !protocol || protocol.medicineId !== id || !parsed) return;
    if (active.some(line => line.medicineId === id)) {setError("Ce médicament figure déjà dans le traitement."); setProtocolMedicine(null); return;}
    if (followUp && !selectedPathology) {setError("La pathologie choisie n’est plus suivie. Choisissez-en une autre ou laissez ce champ vide."); setProtocolMedicine(null); return;}
    const line: ChronicEvent = {id:`ce-new-${++draftSeq}`,lineId:`line-${crypto.randomUUID()}`,date:clinicalClock().date,time:clinicalClock().time,kind:"started",name:seed.name,medicineId:id,...(selectedPathology ? {followUp:selectedPathology.name,pathologyId:selectedPathology.id} : {}),posology:protocol.posology,duration:protocol.supply,supply:parsed,doctorId:doctor.id};
    if (filed) dispatch({type:"treatmentEvent",id:filed.id,event:line}); else setDraft(prev => [...prev,line]);
    setError(""); setProtocolMedicine(null); setMedicineQuery("");
    dispatch({type:"toast",text:`Protocole ajouté · ${protocol.source === "demo" ? "exemple fictif" : "session"} · vérifiez et adaptez au patient.`});
  };
  const adjustedLine = adjust && running.find(item => chronicLineKey(item) === adjust.lineId);
  const dirty = (building && draft.length > 0) || !!(name || medicineQuery.trim() || posology.trim() || duration.trim() || supply || followUp) ||
    !!(adjust && adjustedLine && (adjust.posology !== adjustedLine.posology || adjust.duration !== adjustedLine.duration || JSON.stringify(adjust.supply) !== JSON.stringify(adjustedLine.supply))) ||
    !!(stopLine && stopReason.trim()) || !!(errorLine && errorReason.trim()) || !!pendingChange ||
    !!(reactivateLine && (reactivatePosology !== reactivateLine.posology || reactivateDuration !== reactivateLine.duration || JSON.stringify(reactivateSupply) !== JSON.stringify(reactivateLine.supply)));
  requestLeave.current = (proceed) => {
    if (!dirty) return true;
    pendingLeave.current = proceed;
    leaveFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setConfirmLeave(true);
    return false;
  };
  useEffect(() => {
    setTreatmentLeaveGuard(proceed => requestLeave.current(proceed));
    return () => setTreatmentLeaveGuard(null);
  }, [setTreatmentLeaveGuard]);
  useEffect(() => {
    if (!dirty) return;
    const onBeforeUnload = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ""; };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [dirty]);

  if (!patient) return null;
  if (!building && !filed) return null;

  const memberOf = (id: string) => state.members.find((item) => item.id === id);
  const nameOfDoctor = (id: string, snapshot?: string) => {
    const member = memberOf(id);
    if (!member) return snapshot ? `${snapshot} · ancien membre` : "Auteur non renseigné";
    return memberDisplayName(member, state.signedInId);
  };
  /** how many of the cabinet's doctors have written on this treatment */
  const signers = new Set(sorted.map((entry) => entry.doctorId)).size;

  /** One more action, timed at the app's clock, on the medicine as it reads after the action:
      a renewal keeps the dose and the course, an adjustment brings the ones just written. */
  const record = (
    kind: ChronicEventKind,
    medicine: ChronicEvent,
    posology = medicine.posology,
    duration = medicine.duration,
    reason?: string,
    directions: MedicationDirections | null | undefined = medicine.directions,
    quantity: number | null | undefined = medicine.quantity,
    supply: TreatmentSupply | null | undefined = medicine.supply,
  ) => {
    if (!mayEdit || !doctor) return;
    if (["started", "renewed", "changed", "extended", "reactivated"].includes(kind) && !availableMedicine(medicine.medicineId)) { dispatch({type: "toast", text: "Médicament non actif ou non reconnu : choisissez un médicament actif du référentiel."}); return; }
    const event: ChronicEvent = {
      id: `ce-new-${++draftSeq}`,
      date: clinicalClock().date,
      time: clinicalClock().time,
      kind,
      lineId: chronicLineKey(medicine),
      ...(reason?.trim() ? { reason: reason.trim() } : {}),
      name: medicine.name,
      medicineId: medicine.medicineId,
      followUp: medicine.followUp,
      pathologyId: medicine.pathologyId,
      posology,
      directions: directions ?? undefined,
      quantity: quantity ?? undefined,
      supply: supply ?? undefined,
      duration,
      doctorId: doctor.id,
    };
    if (filed) dispatch({ type: "treatmentEvent", id: filed.id, event });
    else setDraft((prev) => [...prev, event]);
  };

  /** the dose or the course of a running line, as the doctor rewrites it today */
  const saveAdjust = (event: React.FormEvent) => {
    event.preventDefault();
    if (!adjust || !mayEdit) return;
    const line = active.find((item) => chronicLineKey(item) === adjust.lineId);
    if (!line) return;
    const posology = adjust.posology.trim().replace(/\s+/g, " ");
    const duration = adjust.duration.trim().replace(/\s+/g, " ");
    if (!posology) {
      setAdjustError("Saisissez les consignes de prise destinées au patient.");
      return;
    }
    if (!duration) {
      setAdjustError(
        "Saisissez un nombre entier positif, puis choisissez une durée ou une quantité.",
      );
      return;
    }
    if (duration !== line.duration && !adjust.supply) {
      setAdjustError(
        "Saisissez un nombre entier positif, puis choisissez une durée ou une quantité.",
      );
      return;
    }
    if (posology === line.posology && duration === line.duration) {
      setAdjustError("Aucune modification détectée.");
      return;
    }

    setAdjustError("");
    setPendingChange({
      before: line,
      posology,
      duration,
      supply: adjust.supply,
    });
  };

  const add = (event: React.FormEvent) => {
    event.preventDefault();
    if (!mayEdit || !doctor) return;
    const seed = medicineCatalog.find((item) => item.id === name);
    if (!seed || !availableMedicine(seed.id)) {
      setError("Sélectionnez un médicament actif dans le catalogue.");
      return;
    }
    if (active.some((line) => line.medicineId === seed.id)) {
      setError(`${medicineDisplayName(seed.name, seed.id)} figure déjà dans ce traitement.`);
      return;
    }
    const selectedPathology = activePatientPathologies(patient).find(item => item.id === followUp);
    if (followUp && !selectedPathology) {
      setError("La pathologie choisie n’est plus incluse dans les suivis de ce dossier. Choisissez-en une autre ou laissez ce champ vide.");
      return;
    }
    if (!posology.trim()) {
      setError("Saisissez la posologie.");
      return;
    }
    if (autoPosology && !posologyChecked) {
      setError("Confirmez la vérification de la posologie préremplie pour ce patient.");
      return;
    }
    if (!duration.trim()) {
      setError(
        "Saisissez un nombre entier positif, puis choisissez une durée ou une quantité.",
      );
      return;
    }
    if (!supply) {
      setError(
        "Saisissez un nombre entier positif, puis choisissez une durée ou une quantité.",
      );
      return;
    }
    const line: ChronicEvent = {
      id: `ce-new-${++draftSeq}`,
      lineId: `line-${crypto.randomUUID()}`,
      date: clinicalClock().date,
      time: clinicalClock().time,
      kind: "started",
      name: seed.name,
      medicineId: seed.id,
      ...(selectedPathology ? { followUp: selectedPathology.name, pathologyId: selectedPathology.id } : {}),
      posology: posology.trim(),
      supply,
      duration: duration.trim(),
      doctorId: doctor.id,
    };
    if (filed) dispatch({ type: "treatmentEvent", id: filed.id, event: line });
    else setDraft((prev) => [...prev, line]);
    setError("");
    setName("");
    setMedicineOpen(false);
    setMedicineQuery("");
    setProtocolNotice("");
    setPosology("");
    setAutoPosology(false); setPosologyChecked(false);
    setFollowUp("");
    setDuration("");
    setSupply(undefined);
    setDurationKey((key) => key + 1);
  };

  const file = () => {
    if (!mayEdit) return;
    if (draft.length === 0) {
      setError("Ajoutez au moins un médicament avant d’enregistrer le traitement.");
      return;
    }
    const treatment: ChronicTreatment = {
      id: `ct-${crypto.randomUUID()}`,
      patientId: patient.id,
      date: draft[0].date,
      time: draft[0].time,
      events: draft,
    };
    dispatch({ type: "treatmentFile", treatment });
  };

  const opened = sorted[0];
  const last = sorted[sorted.length - 1];
  const patientName = patient.name;

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col px-[15px] pb-[15px]">
      <section className="flex min-h-0 flex-1 flex-col rounded-[12px] bg-white px-[22px] py-[20px]">
        {/* who, and the way out */}
        <div className="flex flex-wrap items-center gap-[8px]">
          <button
            type="button"
            aria-label="Retour au dossier patient"
            onClick={() => dispatch({ type: "record", id: patient.id })}
            className="clinical-touch flex size-[40px] shrink-0 cursor-pointer items-center justify-center rounded-full bg-[#f1f4f8] text-[#232c44] transition-colors hover:bg-[#e6ebf2] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44]"
          >
            <ArrowLeft aria-hidden="true" className="size-[18px]" />
          </button>
          <span className="flex min-w-0 flex-wrap items-center gap-[7px] rounded-full bg-[#f7f9fb] px-[9px] py-[5px] ring-inset ring-1 ring-[#eef2f7]">
            <PatientAvatar patient={patient} size={20} />
            <span className="min-w-0 break-words font-text text-[13px] font-semibold leading-[1.3] tracking-[-0.02em] text-[#050515]">
              {patientName}
            </span>
            <span className="shrink-0 font-text text-[12px] leading-none tracking-[0.02em] text-[#5c6571]">
              {patient.mrn}
            </span>
          </span>

          <span className="ml-auto flex flex-wrap items-center gap-[6px]">
            <h1 className="rounded-full bg-[#eef1f5] px-[10px] py-[5px] font-text text-[12px] font-semibold uppercase leading-none tracking-[0.04em] text-[#59626e]">
              Traitement chronique
            </h1>
            <span className="font-text text-[12px] leading-none tracking-[-0.01em] text-[#5c6571]">
              {active.length} en cours · {inactive.length} arrêtés
              {opened ? ` · depuis le ${dayLong(opened.date)}` : ""}
            </span>
            {building ? (
              <button
                type="button"
                onClick={file}
                disabled={!mayEdit}
                className="clinical-touch flex min-h-[40px] cursor-pointer disabled:opacity-50 items-center gap-[5px] rounded-full bg-navy px-[13px] py-[7px] font-text text-[13px] font-semibold leading-none text-[#f5fdff] transition-[filter,transform] hover:brightness-125 active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0b1020]"
              >
                <Check aria-hidden="true" className="size-[12px] shrink-0" strokeWidth={1.8} />
                Enregistrer dans le dossier
              </button>
            ) : null}
          </span>
        </div>

        {/* Treatment and its editor stay together on the left; history remains a separate panel.
            On narrow screens they stack in reading order without clipping the timeline. */}
        <div role="region" aria-label="Contenu du traitement chronique" tabIndex={0} className="scroll-thin mt-[14px] grid min-h-0 flex-1 content-start grid-cols-1 items-start gap-[10px] overflow-y-auto pb-24 [scroll-padding-bottom:100px] md:grid-cols-[minmax(0,1.5fr)_minmax(250px,1fr)] xl:grid-cols-[minmax(0,1fr)_340px] xl:grid-rows-[minmax(0,1fr)] xl:items-stretch xl:overflow-hidden xl:pb-0">
          <div role="region" aria-label="Traitement et ajout de médicament" tabIndex={0} className="scroll-thin flex min-w-0 flex-col gap-[10px] focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#232c44] xl:min-h-0 xl:overflow-y-auto xl:overscroll-contain xl:pr-[6px] xl:pb-4">
            {/* Current treatment and the form to add another medicine. */}
            <div className={`${CARD} min-w-0 flex flex-col`}>
              <div className="flex items-baseline gap-[6px]">
                <p className={HEADING}>Traitement</p>
                <span className="font-text text-[12px] leading-none tracking-[-0.01em] text-[#5c6571]">
                  {last
                    ? `Dernière modification : ${dayShort(last.date)} à ${clock(last.time)} · ${nameOfDoctor(last.doctorId, last.doctorNameSnapshot)}`
                    : "Aucun traitement enregistré"}
                </span>
              </div>

              {sorted.length === 0 ? (
                <p className="mt-[10px] rounded-[8px] bg-white px-[10px] py-[9px] font-text text-[12px] leading-[1.45] tracking-[-0.01em] text-[#5c6571] ring-inset ring-1 ring-[#eef2f7]">
                  Aucun médicament enregistré pour le moment. Ajoutez un médicament ci-dessous pour commencer le suivi.
                </p>
              ) : active.length + inactive.length === 0 ? (
                <p className="mt-[10px] rounded-[8px] bg-white px-[10px] py-[9px] text-[12px] leading-[1.45] text-[#5c6571]">Aucun médicament en cours, arrêté ou suspendu. Les saisies erronées restent visibles dans l’historique.</p>
              ) : (
                <ul className="mt-[9px] flex flex-col gap-[5px]">
                  {[...active, ...inactive].map((line, index) => {
                    const stopped =
                      line.kind === "stopped" || line.kind === "paused";
                    return (
                      <Fragment key={chronicLineKey(line)}>
                        {(index === 0 || index === active.length) && (
                          <li className="mt-2 font-text text-[12px] font-semibold uppercase tracking-[0.05em] text-[#5c6571]">
                            {index < active.length
                              ? `En cours · ${active.length}`
                              : `Arrêtés ou suspendus · ${inactive.length}`}
                          </li>
                        )}
                        <li className="flex flex-wrap items-center gap-[8px] rounded-[8px] bg-white px-[10px] py-[8px] ring-inset ring-1 ring-[#eef2f7]">
                          <span className="min-w-0 flex-1">
                            <span className="block break-words font-text text-[13px] font-semibold leading-[1.4] tracking-[-0.02em] text-[#050515]">
                              {medicineDisplayName(line.name, line.medicineId)}
                            </span>
                            <span className="mt-[4px] block break-words font-text text-[12px] leading-[1.4] tracking-[-0.01em] text-[#5c6571]">
                              {!availableMedicine(line.medicineId) && <span className="mb-1 block font-semibold text-[#925914]">Médicament historique non actif ou non reconnu dans le fichier actuel.</span>}
                              {line.posology} · {displaySupply(line.duration, line.supply)}
                              {line.quantity !== undefined &&
                                ` · Quantité : ${line.quantity} (unité non précisée)`}
                            </span>
                            {line.followUp && <span className="mt-1 block break-words text-[12px] leading-[1.4] text-[#46566a]">{line.pathologyId ? "Pathologie associée" : "Suivi associé (ancien)"} : {line.followUp}</span>}
                            {stopped && (
                              <span className="mt-1 block text-[12px] text-[#5c6571]">
                                {line.kind === "paused" ? "Suspendu" : "Arrêté"}{" "}
                                {dayLong(line.date)} {line.time} ·{" "}
                                {nameOfDoctor(line.doctorId, line.doctorNameSnapshot)}
                                {line.reason ? ` · ${line.reason}` : ""}
                              </span>
                            )}
                          </span>
                          <span
                            className={`shrink-0 rounded-full px-[7px] py-[3px] font-text text-[12px] font-semibold leading-none tracking-[-0.02em] ${
                              stopped
                                ? "bg-[#e6eaf0] text-[#3f4652]"
                                : "bg-lime text-[#315610]"
                            }`}
                          >
                            {stopped ? CHRONIC_KIND[line.kind].label : "En cours"}
                          </span>
                          {filed && line.kind === "stopped" && mayEdit && (
                            <button
                              type="button"
                              aria-label={`Reprendre le traitement ${medicineDisplayName(line.name, line.medicineId)}`}
                              disabled={active.some(
                                (item) => item.medicineId === line.medicineId,
                              )}
                              onClick={() => {

                                if (!availableMedicine(line.medicineId)) { dispatch({ type: "toast", text: "Reprise impossible : médicament non actif ou non reconnu dans le référentiel." }); return; }
                                setReactivateLine(line);
                                setReactivatePosology(line.posology);
                                setReactivateDuration(line.duration);
                                setReactivateSupply(line.supply);
                                setReactivateChecked(false);
                                setReactivateError("");
                              }}
                              className="clinical-touch min-h-[40px] cursor-pointer rounded-full bg-white px-[8px] py-[4px] font-text text-[12px] font-semibold leading-none text-[#1e3d8f] ring-1 ring-inset ring-[#cbd9ed] hover:bg-[#eef4fb] focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                            >
                              Reprendre
                            </button>
                          )}
                          {filed && !stopped && mayEdit && (
                            <span className="flex shrink-0 items-center gap-[4px]">
                              <button
                                type="button"
                                aria-expanded={
                                  adjust?.lineId === chronicLineKey(line)
                                }
                                onClick={() => {

                                  if (!availableMedicine(line.medicineId)) { dispatch({ type: "toast", text: "Modification impossible : médicament non actif ou non reconnu dans le référentiel. L’arrêt reste possible." }); return; }
                                  setAdjustError("");
                                  setAdjust({
                                    lineId: chronicLineKey(line),
                                    posology: line.posology,
                                    duration: line.duration,
                                    supply: line.supply,
                                  });
                                }}
                                aria-label={`Modifier la posologie, la durée ou la quantité de ${medicineDisplayName(line.name, line.medicineId)}`}
                                className={`clinical-touch min-h-[40px] cursor-pointer rounded-full px-[8px] py-[4px] font-text text-[12px] font-semibold leading-none transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44] ${
                                  adjust?.lineId === chronicLineKey(line)
                                    ? "bg-navy text-[#f5fdff]"
                                    : "bg-white text-[#232c44] ring-inset ring-1 ring-[#e4e9f0] hover:bg-[#eef2f7]"
                                }`}
                              >
                                Modifier
                              </button>
                              <button
                                type="button"
                                onClick={() => {

                                  setStopReason("");
                                  setStopLine(line);
                                }}
                                aria-label={`Arrêter ${medicineDisplayName(line.name, line.medicineId)}`}
                                className="clinical-touch min-h-[40px] cursor-pointer rounded-full bg-white px-[8px] py-[4px] font-text text-[12px] font-semibold leading-none text-[#9b1c1c] ring-inset ring-1 ring-[#f0d6d4] transition-colors hover:bg-[#fdf2f1] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9b1c1c]"
                              >
                                Arrêter
                              </button>
                            </span>
                          )}

                          {mayEdit && (
                            <button
                              type="button"
                              aria-label={`Retirer une saisie erronée : ${medicineDisplayName(line.name, line.medicineId)}`}
                              onClick={() => {  setErrorReason(""); setErrorLine(line); }}
                              className="clinical-touch min-h-[40px] rounded-full bg-white px-[10px] font-text text-[12px] font-semibold text-[#77480a] ring-1 ring-inset ring-[#ddc7a1] hover:bg-[#fff7ec] focus-visible:outline-2 focus-visible:outline-offset-2"
                            >Retirer une saisie erronée</button>
                          )}

                          {adjust?.lineId === chronicLineKey(line) && (
                            <form
                              onSubmit={saveAdjust}
                              aria-label={`Modifier ${medicineDisplayName(line.name, line.medicineId)}`}
                              className="mt-[2px] w-full border-t border-dashed border-[#e1e6ee] pt-[8px]"
                            >
                              <div className="flex flex-wrap items-end gap-x-[8px] gap-y-[6px]">
                                <label className="flex w-full flex-col gap-[4px]">
                                  <span className={LABEL}>Posologie</span>
                                  <input
                                    autoFocus
                                    aria-label={`Posologie de ${medicineDisplayName(line.name, line.medicineId)}`}
                                    value={adjust.posology}
                                    onChange={(event) =>
                                      setAdjust({
                                        ...adjust,
                                        posology: event.target.value,
                                      })
                                    }
                                    className={FIELD}
                                  />
                                </label>
                                <SupplyInput
                                  key={adjust.lineId}
                                  label={`Modification de ${medicineDisplayName(line.name, line.medicineId)}`}
                                  value={adjust.duration}
                                  supply={adjust.supply}
                                  onChange={(duration, supply) =>
                                    setAdjust({ ...adjust, duration, supply })
                                  }
                                />
                              </div>

                              <div className="mt-[7px] flex flex-wrap items-center gap-[6px]">
                                <p className="mr-auto font-text text-[12px] leading-[1.4] tracking-[-0.01em] text-[#5c6571]">
                                  Modifié par{" "}
                                  {doctor
                                    ? memberDisplayName(doctor, state.signedInId)
                                    : "le médecin connecté"}{" "}
                                  · la ligne précédente reste dans l’historique
                                </p>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setAdjust(null);
                                    setAdjustError("");
                                  }}
                                  className="clinical-touch min-h-[40px] cursor-pointer rounded-full px-[9px] py-[5px] font-text text-[12px] font-semibold leading-none text-[#59626e] transition-colors hover:bg-[#eef2f7] hover:text-[#232c44] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44]"
                                >
                                  Annuler
                                </button>
                                <button
                                  type="submit"
                                  className="clinical-touch min-h-[40px] cursor-pointer rounded-full bg-navy px-[11px] py-[5px] font-text text-[12px] font-semibold leading-none text-[#f5fdff] transition-[filter,transform] hover:brightness-125 active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0b1020]"
                                >
                                  Vérifier la modification
                                </button>
                              </div>

                              {adjustError && (
                                <p
                                  role="alert"
                                  className="mt-[6px] font-text text-[12px] font-semibold leading-none tracking-[-0.01em] text-[#9b1c1c]"
                                >
                                  {adjustError}
                                </p>
                              )}
                            </form>
                          )}
                        </li>
                      </Fragment>
                    );
                  })}
                </ul>
              )}

            </div>

            {mayEdit ? (
              <form onSubmit={add} className={`${CARD} min-w-0`}>
                <div className="flex flex-wrap items-baseline gap-[6px]">
                  <p className={HEADING}>Ajouter un médicament</p>
                  <span className="ml-auto font-text text-[12px] leading-none text-[#5c6571]">
                    {medicineFile.loading ? "Chargement du fichier…" : medicineFile.error ? "Fichier indisponible" : `${medicineFile.products.length} produits marqués actifs dans le fichier` }
                  </span>
                </div>
                <section aria-label="Allergies et sécurité du médicament" className="mt-3 rounded-[8px] border border-[#eed6cb] bg-[#fff9f5] px-3 py-2 text-[12px] leading-[1.45] text-[#593c30]">
                  <p className="font-semibold">Allergies et intolérances du dossier</p>
                  {!can("records.view") ? <p className="mt-1">Accès au dossier non autorisé : informations indisponibles.</p> : allergiesOf(fileOf(patient).allergies).length > 0 ? <ul className="mt-1 flex flex-wrap gap-x-3 gap-y-1">{allergiesOf(fileOf(patient).allergies).map(allergy => <li key={allergy.id} className="break-words"><strong>{allergy.name}</strong> · {ALLERGEN_KIND[allergy.kind].label}{allergy.reaction?.trim() ? ` · ${allergy.reaction}` : ""}</li>)}</ul> : <p className="mt-1">{patient.allergyAssessment?.status === "none-known" ? "Aucune allergie ni intolérance connue déclarée." : patient.allergyAssessment?.status === "unable" ? "Allergies impossibles à déterminer." : "Allergies non renseignées."}</p>}
                </section>
                <label className="mt-3 flex w-full min-w-0 flex-col gap-[4px]">
                  <span className={LABEL}>Pathologie suivie associée · facultatif</span>
                  <SearchSelect aria-label="Pathologie suivie associée au médicament" value={followUp} onChange={event => setFollowUp(event.target.value)}>
                    <option value="">Aucune pathologie associée</option>
                    {activePatientPathologies(patient).map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
                  </SearchSelect>
                </label>
                {activePatientPathologies(patient).length === 0 && <p className="mt-1 text-[12px] text-[#59626e]">Aucune pathologie incluse dans les suivis de ce patient.</p>}
                {followUp && !selectedDiagnosisId && <p className="mt-1 text-[12px] text-[#59626e]">Cette pathologie ne possède pas d’identifiant de diagnostic ; seuls vos médicaments les plus prescrits sont proposés.</p>}
                <div className="mt-[8px] grid gap-[6px]">
                  <div className="flex min-w-0 flex-col gap-[4px]">
                    <span id="chronic-medicine-label" className={LABEL}>Médicament</span>
                    <Popover open={medicineOpen} onOpenChange={(open) => { setMedicineOpen(open); if (!open) { setMedicineQuery(""); setProtocolMedicine(null); } }}>
                      <PopoverTrigger asChild>
                        <Button id="chronic-medicine" disabled={medicineFile.loading || medicineFile.error} type="button" variant="outline" role="combobox" aria-labelledby="chronic-medicine-label chronic-medicine-value" aria-expanded={medicineOpen} className="clinical-touch !h-auto min-h-[40px] w-full justify-between border-[#75808f] bg-white px-[9px] text-left text-[13px] font-normal text-[#0b1020] shadow-none hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44]">
                          <span id="chronic-medicine-value" className="min-w-0 whitespace-normal break-words">{name ? medicineDisplayName(medicineCatalog.find((item) => item.id === name)?.name ?? name, name) : "Choisir un médicament…"}</span>
                          <ChevronsUpDown aria-hidden="true" className="size-4 shrink-0 text-[#59626e]" />
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent aria-label="Rechercher un médicament" align="start" collisionPadding={8} className="w-[var(--radix-popover-trigger-width)] p-0" onEscapeKeyDown={(event) => event.stopPropagation()} onOpenAutoFocus={(event) => event.preventDefault()}>
                        <Command shouldFilter={false}>
                          {!protocolMedicine && <CommandInput aria-label="Rechercher un médicament" placeholder="Rechercher un médicament…" value={medicineQuery} onValueChange={setMedicineQuery} autoFocus />}
                          <CommandList>
                            {protocolMedicine ? <><div className="px-3 py-2 text-[12px] font-semibold text-[#40536e]">Protocoles disponibles · vérifiez et adaptez au patient</div>{doctorProtocols.map((protocol,index) => ({protocol,index})).filter(({protocol}) => protocol.medicineId === protocolMedicine && !!protocolSupply(protocol.supply)).map(({protocol,index}) => <CommandItem key={`${protocol.source}-${index}`} value={`selected-protocol-${index}`} onSelect={() => addProtocol(protocolMedicine,index)}><span className="min-w-0 whitespace-normal break-words"><strong className="block">{protocol.posology} · {prescriptionSupply(protocol.supply)}</strong><span className="block text-[12px] text-[#59626e]">{protocol.source === "demo" ? "Exemple fictif" : "Session"} · {protocol.support} prescription{protocol.support === 1 ? "" : "s"}</span></span></CommandItem>)}<CommandItem value="manual-entry" onSelect={() => {selectManualMedicine(protocolMedicine); setProtocolMedicine(null);}}>Saisie manuelle…</CommandItem><CommandItem value="back-to-medicines" onSelect={() => setProtocolMedicine(null)}>Retour à la recherche</CommandItem></> : <>
                            <CommandEmpty>{medicineQuery.trim().length < 2 ? "Aucun médicament fréquent dans cette session. Saisissez au moins deux caractères pour rechercher." : "Aucun médicament trouvé."}</CommandEmpty>
                            {!medicineQuery.trim() && diagnosisMedicines.length > 0 && <div className="px-3 pb-1 pt-2 text-[12px] font-semibold text-[#59626e]">Vos médicaments associés à ce diagnostic · session en cours</div>}
                            {!medicineQuery.trim() && diagnosisMedicines.map(({product, count}) => <CommandItem key={`diagnosis:${product.id}`} value={`diagnosis:${product.id}`} data-kind="diagnosis-medicine" onSelect={() => selectMedicine(product.id)}><span className="min-w-0 flex-1 whitespace-normal break-words"><strong className="block text-[13px] text-[#172b4d]">{medicineDisplayName(product.name, product.id)}</strong><span className="mt-1 block text-[12px] text-[#59626e]">{count} ligne{count === 1 ? "" : "s"} de prescription · cette session</span></span>{name === product.id && <Check aria-label="Sélectionné" className="size-4 shrink-0" />}</CommandItem>)}
                            {!medicineQuery.trim() && demoDiagnosisMedicines.length > 0 && <div className="px-3 pb-1 pt-2 text-[12px] font-semibold text-[#59626e]">Exemples fictifs associés à ce diagnostic · démonstration</div>}
                            {!medicineQuery.trim() && demoDiagnosisMedicines.map(({product, count}) => <CommandItem key={`demo-diagnosis:${product.id}`} value={`demo-diagnosis:${product.id}`} data-kind="demo-diagnosis-medicine" onSelect={() => selectMedicine(product.id)}><span className="min-w-0 flex-1 whitespace-normal break-words"><strong className="block text-[13px] text-[#172b4d]">{medicineDisplayName(product.name, product.id)}</strong><span className="mt-1 block text-[12px] text-[#59626e]">{count} ligne{count === 1 ? "" : "s"} fictive{count === 1 ? "" : "s"} · ne constitue pas une indication</span></span>{name === product.id && <Check aria-label="Sélectionné" className="size-4 shrink-0" />}</CommandItem>)}
                            {!medicineQuery.trim() && generalMedicines.length > 0 && <div className="px-3 pb-1 pt-2 text-[12px] font-semibold text-[#59626e]">Mes médicaments les plus prescrits · session en cours</div>}
                            {!medicineQuery.trim() && generalMedicines.map(({product, count}) => <CommandItem key={`frequent:${product.id}`} value={`frequent:${product.id}`} data-kind="frequent-medicine" onSelect={() => selectMedicine(product.id)}><span className="min-w-0 flex-1 whitespace-normal break-words"><strong className="block text-[13px] text-[#172b4d]">{medicineDisplayName(product.name, product.id)}</strong><span className="mt-1 block text-[12px] text-[#59626e]">{count} ligne{count === 1 ? "" : "s"} de prescription · cette session</span></span>{name === product.id && <Check aria-label="Sélectionné" className="size-4 shrink-0" />}</CommandItem>)}
                            {(medicineQuery.trim().length < 2 ? [] : medicineCatalog.map(item => ({ item, score: medicineSearchScore(medicineQuery, item.brand, item.searchFields) })).filter((result): result is typeof result & { score: number } => result.score !== null).sort((a, b) => a.score - b.score || a.item.brand.localeCompare(b.item.brand, "fr", { sensitivity: "base" })).slice(0, 50)).map(({item}) => (
                              <CommandItem key={item.id} value={item.id} data-kind="medicine" onSelect={() => selectMedicine(item.id)}>
                                <span className="min-w-0 flex-1 whitespace-normal break-words"><strong className="block text-[13px] text-[#172b4d]">{medicineDisplayName(item.name, item.id)}</strong><span className="mt-1 block text-[12px] leading-[1.4] text-[#59626e]">{item.id.startsWith("personal:") ? "Ajout personnel · non vérifié" : item.searchFields.map((field, index) => index === 3 ? medicineFormDisplay(field) : field).filter((field, index) => index !== 1 && Boolean(field)).slice(0, 4).join(" · ")}</span></span>
                                {name === item.id && <Check aria-label="Sélectionné" className="size-4 shrink-0" />}
                              </CommandItem>
                            ))}
                            </>}
                          </CommandList>
                        </Command>
                      </PopoverContent>
                    </Popover>
                  </div>
                </div>
                {selectedDiagnosisId && <p className="mt-1 text-[12px] text-[#59626e]">Les médicaments associés au diagnostic sont des prescriptions antérieures, pas une preuve d’indication.</p>}
                {protocolNotice && <p role="status" className="mt-2 text-[12px] leading-[1.4] text-[#40536e]">{protocolNotice}</p>}
                <label className="mt-3 flex flex-col gap-[4px]">
                  <span className={LABEL}>Posologie</span>
                  <input
                    aria-label="Posologie"
                    ref={posologyInput}
                    value={posology}
                    onChange={(event) => { setPosology(event.target.value); setPosologyChecked(false); }}
                    placeholder="Ex. : 1 comprimé le matin"
                    className={FIELD}
                  />
                </label>
                {name && <div className="mt-2" aria-label="Suggestions de posologie">
                  {posologySuggestions.length > 0 ? <><p className="text-[12px] font-semibold text-[#40536e]">Vos posologies précédentes · session en cours</p><p className="mt-1 text-[12px] leading-[1.4] text-[#59626e]">La plus fréquente est préremplie à la sélection du médicament. Vérifiez et adaptez au patient.</p><ul className="mt-1.5 flex flex-wrap gap-1.5">{posologySuggestions.map(suggestion => <li key={suggestion.text}><button type="button" onClick={() => { setPosology(suggestion.text); setAutoPosology(true); setPosologyChecked(false); posologyInput.current?.focus(); }} className="clinical-touch min-h-[40px] max-w-full rounded-[8px] bg-white px-3 py-2 text-left text-[12px] leading-[1.4] text-[#232c44] ring-1 ring-inset ring-[#cbd7e4] hover:bg-[#eef4fb] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44]"><span className="break-words font-semibold">{suggestion.text}</span><span className="ml-2 whitespace-nowrap text-[#59626e]">{suggestion.count} fois</span></button></li>)}</ul></> : <p className="text-[12px] leading-[1.4] text-[#59626e]">Aucune posologie précédente pour ce produit dans cette session. Saisie libre.</p>}
                </div>}
                {autoPosology && <label className="mt-3 flex items-start gap-2 text-[12px] leading-[1.45] text-[#593c30]"><input type="checkbox" checked={posologyChecked} onChange={event => setPosologyChecked(event.target.checked)} className="mt-0.5 size-4 shrink-0" /><span>J’ai vérifié et adapté la posologie proposée à ce patient.</span></label>}
                <div className="mt-[8px] flex flex-wrap items-end gap-[6px]">
                  <SupplyInput
                    key={durationKey}
                    label="Médicament"
                    value={duration}
                    supply={supply}
                    onChange={(duration, supply) => {
                      setDuration(duration);
                      setSupply(supply);
                    }}
                  />
                  <button
                    type="submit"
                    className="clinical-touch flex min-h-[40px] w-full cursor-pointer items-center justify-center gap-[5px] rounded-full bg-navy px-[13px] font-text text-[13px] font-semibold leading-none text-[#f5fdff] transition-[filter,transform] hover:brightness-125 active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0b1020] sm:w-auto"
                  >
                    Ajouter au traitement
                  </button>
                  {error && (
                    <p
                      role="alert"
                      className="font-text text-[12px] font-semibold leading-none tracking-[-0.01em] text-[#9b1c1c]"
                    >
                      {error}
                    </p>
                  )}
                </div>
              </form>
            ) : (
              <p className={`${CARD} text-[13px] text-[#59626e]`}>
                Lecture seule : l’autorisation de prescrire et la connexion d’un médecin sont nécessaires pour modifier le traitement.
              </p>
            )}
          </div>

          {/* L’historique reste intact ; les actions récentes sont présentées en premier. */}
          <div role="region" aria-label="Historique du traitement" tabIndex={0} className={`${CARD} scroll-thin flex min-w-0 flex-col focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#232c44] xl:min-h-0 xl:overflow-y-auto xl:overscroll-contain`}>
            <div className="flex items-baseline gap-[6px]">
              <p className={HEADING}>Historique</p>
              <span className="ml-auto font-text text-[12px] leading-none tabular-nums tracking-[-0.01em] text-[#5c6571]">
                {sorted.length} {sorted.length === 1 ? "action" : "actions"}
                {signers > 0
                  ? ` · ${signers} ${signers === 1 ? "médecin" : "médecins"}`
                  : ""}
              </span>
            </div>

            <p className="mt-1 text-[12px] text-[#5c6571]">Plus récent en premier</p>
            {sorted.length === 0 ? (
              <p className="mt-[10px] font-text text-[12px] leading-[1.45] tracking-[-0.01em] text-[#5c6571]">
                Aucun historique pour le moment. Ajoutez un médicament pour enregistrer la première ligne du traitement.
              </p>
            ) : (
              <ol className="mt-[10px] flex flex-col">
                {[...sorted].reverse().map((entry, index) => {
                  const kind = CHRONIC_KIND[entry.kind];
                  const lastOne = index === sorted.length - 1;
                  const previous = sorted
                    .slice(0, sorted.length - 1 - index)
                    .reverse()
                    .find(
                      (event) =>
                        chronicLineKey(event) === chronicLineKey(entry),
                    );
                  return (
                    <li key={entry.id} className="flex gap-[9px]">
                      {/* the rail */}
                      <span className="relative flex w-[11px] shrink-0 justify-center">
                        {!lastOne && (
                          <span
                            aria-hidden="true"
                            className="absolute top-[9px] bottom-[-9px] w-px bg-[#dfe6f2]"
                          />
                        )}
                        <span
                          aria-hidden="true"
                          className={`relative mt-[4px] size-[7px] rounded-full ring-2 ring-[#f7f9fb] ${
                            entry.kind === "stopped"
                              ? "bg-[#c8b0ae]"
                              : entry.kind === "started"
                                ? "bg-[#1e3d8f]"
                                : "bg-[#315610]"
                          }`}
                        />
                      </span>
                      <div className="min-w-0 flex-1 pb-[10px]">
                        <div className="flex flex-wrap items-baseline gap-[6px]">
                          <span className="font-text text-[12px] font-semibold leading-none tabular-nums tracking-[-0.01em] text-[#3f4652]">
                            {dayLong(entry.date)} {clock(entry.time)}
                          </span>
                          <span
                            className={`rounded-full px-[6px] py-[2px] font-text text-[12px] font-semibold leading-none tracking-[-0.02em] ${kind.className}`}
                          >
                            {kind.label}
                          </span>
                        </div>
                        <p className="mt-[4px] break-words font-text text-[13px] font-semibold leading-[1.4] tracking-[-0.02em] text-[#050515]">
                          {medicineDisplayName(entry.name, entry.medicineId)}
                        </p>
                        {invalidLineKeys.has(chronicLineKey(entry)) && entry.kind !== "entered-in-error" && <p className="mt-1 text-[12px] font-semibold text-[#77480a]">Ligne signalée comme saisie erronée</p>}
                        <p className="mt-[3px] font-text text-[12px] leading-[1.4] tracking-[-0.01em] text-[#5c6571]">
                          {entry.kind === "changed" &&
                          previous &&
                          previous.posology !== entry.posology
                            ? `${previous.posology} puis ${entry.posology}`
                            : entry.posology}{" "}
                          · {displaySupply(entry.duration, entry.supply)}
                          {entry.quantity !== undefined &&
                            ` · Quantité : ${entry.quantity} (unité non précisée)`}
                        </p>
                        {entry.followUp && <p className="mt-1 break-words text-[12px] text-[#46566a]">{entry.pathologyId ? "Pathologie associée" : "Suivi associé (ancien)"} : {entry.followUp}</p>}
                        {entry.reason && (
                          <p className="mt-1 break-words text-[12px] text-[#59626e]">
                            Motif : {entry.reason}
                          </p>
                        )}
                        <p className="mt-[2px] font-text text-[12px] leading-none tracking-[-0.01em] text-[#5c6571]">
                          {nameOfDoctor(entry.doctorId, entry.doctorNameSnapshot)}
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ol>
            )}
          </div>
        </div>

        <AlertDialog open={confirmLeave} onOpenChange={open => { setConfirmLeave(open); if (!open) pendingLeave.current = null; }}>
          <AlertDialogContent onEscapeKeyDown={event => event.stopPropagation()} onCloseAutoFocus={event => { event.preventDefault(); if (leaveFocus.current?.isConnected) leaveFocus.current.focus(); }}>
            <div className="border-b border-[#eef1f5] px-5 pb-[13px] pt-4"><AlertDialogTitle>Quitter sans enregistrer ?</AlertDialogTitle></div>
            <div className="px-5 py-4"><AlertDialogDescription>Les modifications non enregistrées seront perdues. Les informations déjà enregistrées dans le dossier restent inchangées.</AlertDialogDescription></div>
            <div className="flex flex-col items-end gap-2 border-t border-[#eef1f5] px-5 py-[13px] sm:flex-row sm:justify-end">
              <AlertDialogCancel className={CONFIRM_SECONDARY}>Continuer la saisie</AlertDialogCancel>
              <AlertDialogAction onClick={() => { const proceed = pendingLeave.current; pendingLeave.current = null; proceed?.(); }} className={`${CONFIRM_PRIMARY} bg-[#9b1c1c] hover:bg-[#7f1d1d]`}>Quitter sans enregistrer</AlertDialogAction>
            </div>
          </AlertDialogContent>
        </AlertDialog>
        <Modal
          open={!!pendingChange}
          onClose={() => setPendingChange(null)}
          labelledBy="confirm-treatment-change"
          title="Confirmer la modification du traitement"
          subtitle={`${patient.name} · ${patient.mrn}`}
          footer={
            <div className="ml-auto flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
              <Button type="button" variant={null} size={null} onClick={() => setPendingChange(null)} className={CONFIRM_SECONDARY}>
                Retour à la modification
              </Button>
              <Button
                type="button" variant={null} size={null}
                onClick={() => {
                  if (!pendingChange) return;
                  const current = active.find(
                    (line) =>
                      chronicLineKey(line) ===
                      chronicLineKey(pendingChange.before),
                  );
                  if (
                    !current ||
                    current.id !== pendingChange.before.id ||
                    !mayEdit
                  ) {
                    setPendingChange(null);
                    setAdjustError(
                      "Le traitement a été modifié. Rouvrez la ligne et vérifiez-la avant de continuer.",
                    );
                    return;
                  }
                  record(
                    pendingChange.posology !== current.posology
                      ? "changed"
                      : "extended",
                    current,
                    pendingChange.posology,
                    pendingChange.duration,
                    undefined,
                    pendingChange.posology === current.posology
                      ? current.directions
                      : null,
                    pendingChange.duration === current.duration ? current.quantity : null,
                    pendingChange.supply ?? null,
                  );
                  setPendingChange(null);
                  setAdjust(null);
                  setAdjustError("");
                }}
                className={`${CONFIRM_PRIMARY} bg-navy hover:brightness-125`}
              >
                Confirmer la modification
              </Button>
            </div>
          }
        >
          {pendingChange && (
            <div className={CONFIRM_BODY}>
              <p className="font-semibold">{medicineDisplayName(pendingChange.before.name, pendingChange.before.medicineId)}</p>
              <div className="grid gap-2 sm:grid-cols-2">
                <div className="rounded-lg bg-[#f7f9fb] p-3">
                  <p className="mb-1 text-[13px] font-semibold uppercase text-[#5c6571]">
                    Avant
                  </p>
                  <p>{pendingChange.before.posology}</p>
                  <p className="mt-1">
                    Durée ou quantité : {displaySupply(pendingChange.before.duration, pendingChange.before.supply)}
                  </p>
                </div>
                <div className="rounded-lg bg-[#eef4fb] p-3">
                  <p className="mb-1 text-[13px] font-semibold uppercase text-[#526b88]">
                    Après
                  </p>
                  <p>{pendingChange.posology}</p>
                  <p className="mt-1">
                    Durée ou quantité : {displaySupply(pendingChange.duration, pendingChange.supply)}
                  </p>
                </div>
              </div>
              <p>
                Médecin responsable de la modification :{" "}
                {doctor ? memberDisplayName(doctor, state.signedInId) : "Non disponible"} · Modification effectuée le {dayLong(clinicalClock().date)} à {clinicalClock().time}
              </p>
              <p className="text-[#5c6571]">
                Vérifiez le patient, le médicament et les consignes avant de confirmer. Les consignes précédentes resteront dans l’historique.
              </p>
            </div>
          )}
        </Modal>

        <Modal
          open={!!reactivateLine}
          onClose={() => setReactivateLine(null)}
          labelledBy="reactivate-treatment-title"
          title="Reprendre le traitement ?"
          subtitle={`${patient.name} · ${patient.mrn}`}
          footer={
            <div className="ml-auto flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
              <button
                type="button"
                onClick={() => setReactivateLine(null)}
                className="clinical-touch min-h-[40px] rounded-full px-4 py-2 text-[13px] font-semibold text-[#5c626b] hover:bg-[#f1f4f8]"
              >
                Annuler
              </button>
              <button
                type="button"
                disabled={!reactivateChecked || !mayEdit}
                onClick={() => {
                  if (!reactivateLine || !mayEdit || !reactivateChecked) return;
                  const current = inactive.find(
                    (line) =>
                      chronicLineKey(line) === chronicLineKey(reactivateLine),
                  );
                  if (
                    !current ||
                    current.kind !== "stopped" ||
                    current.id !== reactivateLine.id ||
                    active.some(
                      (line) => line.medicineId === current.medicineId,
                    )
                  ) {
                    setReactivateError(
                      "Le traitement a changé ou ce médicament est déjà actif. Fermez cette fenêtre et vérifiez la liste à nouveau.",
                    );
                    return;
                  }
                  const posology = reactivatePosology.trim();
                  const duration = reactivateDuration.trim();
                  if (!posology) {
                    setReactivateError("Saisissez la posologie.");
                    return;
                  }
                  if (
                    !duration ||
                    (duration !== current.duration && !reactivateSupply)
                  ) {
                    setReactivateError(
                      "Saisissez un nombre entier positif, puis choisissez une durée ou une quantité.",
                    );
                    return;
                  }
                  record(
                    "reactivated",
                    current,
                    posology,
                    duration,
                    undefined,
                    posology === current.posology ? current.directions : null,
                    null,
                    reactivateSupply ?? null,
                  );
                  setReactivateLine(null);
                }}
                className="clinical-touch min-h-[40px] rounded-full bg-navy px-4 py-2 text-[13px] font-semibold text-white hover:brightness-125 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Confirmer la reprise
              </button>
            </div>
          }
        >
          {reactivateLine && (
            <div className="space-y-4 px-5 py-4 text-[12px] text-[#232c44]">
              <div className="rounded-lg bg-[#f7f9fb] p-3">
                <p className="font-semibold">{medicineDisplayName(reactivateLine.name, reactivateLine.medicineId)}</p>
                <p className="mt-1 text-[#59626e]">
                  Arrêté le {dayLong(reactivateLine.date)} à {reactivateLine.time} ·{" "}
                  {nameOfDoctor(reactivateLine.doctorId, reactivateLine.doctorNameSnapshot)}
                </p>
                {reactivateLine.reason && (
                  <p className="mt-1 text-[#9b1c1c]">
                    Motif de l’arrêt : {reactivateLine.reason}
                  </p>
                )}
              </div>
              <p className="text-[#77500a]">
                Les consignes précédentes sont affichées pour vérification, pas comme recommandation de reprise. Examinez le motif d’arrêt, le patient, le médicament et le contexte clinique avant de confirmer.
              </p>
              <label className="block">
                <span className={`${LABEL} mb-1 block`}>Posologie</span>
                <input
                  aria-label="Posologie après reprise"
                  className={FIELD}
                  value={reactivatePosology}
                  onChange={(event) =>
                    setReactivatePosology(event.target.value)
                  }
                />
              </label>
              <SupplyInput
                key={reactivateLine.id}
                label="Reprise du traitement"
                value={reactivateDuration}
                supply={reactivateSupply}
                onChange={(duration, supply) => {
                  setReactivateDuration(duration);
                  setReactivateSupply(supply);
                }}
              />
              {reactivateLine.quantity !== undefined && (
                <p className="text-[#59626e]">
                  Quantité précédente : {reactivateLine.quantity} (unité non précisée). Elle ne sera pas reprise automatiquement.
                </p>
              )}
              <p className="text-[#59626e]">
                Applicable le {dayLong(clinicalClock().date)} à {clinicalClock().time} ·{" "}
                {doctor ? memberDisplayName(doctor, state.signedInId) : "Aucun médecin connecté"}
              </p>
              <label className="flex items-start gap-2">
                <input
                  type="checkbox"
                  checked={reactivateChecked}
                  onChange={(event) =>
                    setReactivateChecked(event.target.checked)
                  }
                  className="mt-0.5"
                />
                <span>
                  J’ai vérifié le motif d’arrêt et confirmé les consignes adaptées à ce patient.
                </span>
              </label>
              {reactivateError && (
                <p role="alert" className="text-[#9b1c1c]">
                  {reactivateError}
                </p>
              )}
              <p className="text-[13px] text-[#5c6571]">
                Aucune vérification automatique des interactions, allergies ou contre-indications n’est effectuée.
              </p>
            </div>
          )}
        </Modal>

        <Modal
          open={!!errorLine}
          onClose={() => setErrorLine(null)}
          labelledBy="error-treatment-title"
          title="Retirer une saisie erronée ?"
          subtitle={`${patient.name} · ${patient.mrn}`}
          footer={<div className="ml-auto flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
            <Button type="button" variant={null} size={null} onClick={() => setErrorLine(null)} className={CONFIRM_SECONDARY}>Annuler</Button>
            <Button type="button" variant={null} size={null} onClick={() => {
              if (!errorLine || !mayEdit) return;
              const current = running.find((line) => chronicLineKey(line) === chronicLineKey(errorLine));
              if (!current || current.id !== errorLine.id || current.kind === "entered-in-error") { setErrorLine(null); return; }
              if (filed) record("entered-in-error", current, current.posology, current.duration, errorReason);
              else setDraft((previous) => previous.filter((entry) => chronicLineKey(entry) !== chronicLineKey(current)));
              setAdjust(null);
              setErrorLine(null);
            }} className={`${CONFIRM_PRIMARY} bg-[#77480a] hover:bg-[#603a08]`}>Confirmer le retrait</Button>
          </div>}
        >
          {errorLine && <div className={CONFIRM_BODY}>
            <p><strong>{medicineDisplayName(errorLine.name, errorLine.medicineId)}</strong><br />{errorLine.posology} · {displaySupply(errorLine.duration, errorLine.supply)}</p>
            <p>{filed ? "Utilisez cette action uniquement si cette ligne a été ajoutée par erreur. Elle sera retirée de la liste des traitements, sans être considérée comme un arrêt. L’historique conservera la ligne et signalera l’erreur." : "Cette ligne sera retirée du brouillon non enregistré. Ce n’est pas un arrêt de traitement."}</p>
            {filed && <label className="block"><span className="mb-1 block font-semibold">Précision sur l’erreur (facultatif)</span><Textarea value={errorReason} onChange={(event) => setErrorReason(event.target.value)} className={CONFIRM_TEXTAREA} rows={2} /></label>}
          </div>}
        </Modal>

        <Modal
          open={!!stopLine}
          onClose={() => setStopLine(null)}
          labelledBy="stop-treatment-title"
          title="Arrêter le traitement ?"
          subtitle={`${patient.name} · ${patient.mrn}`}
          footer={
            <div className="ml-auto flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
              <Button type="button" variant={null} size={null} onClick={() => setStopLine(null)} className={CONFIRM_SECONDARY}>
                Annuler
              </Button>
              <Button
                type="button" variant={null} size={null}
                onClick={() => {
                  if (
                    stopLine &&
                    active.some(
                      (line) =>
                        chronicLineKey(line) === chronicLineKey(stopLine),
                    )
                  )
                    record(
                      "stopped",
                      stopLine,
                      stopLine.posology,
                      stopLine.duration,
                      stopReason,
                    );
                  setStopLine(null);
                }}
                className={`${CONFIRM_PRIMARY} bg-[#9b1c1c] hover:bg-[#7f1d1d]`}
              >
                Confirmer l’arrêt
              </Button>
            </div>
          }
        >
          {stopLine && (
            <div className={CONFIRM_BODY}>
              <p>
                <strong>{medicineDisplayName(stopLine.name, stopLine.medicineId)}</strong>
                <br />
                {stopLine.posology} · {displaySupply(stopLine.duration, stopLine.supply)}
                {stopLine.quantity !== undefined &&
                  ` · Quantité : ${stopLine.quantity} (unité non précisée)`}
              </p>
              <p>
                Applicable le {dayLong(clinicalClock().date)} à {clinicalClock().time} ·{" "}
                {doctor ? memberDisplayName(doctor, state.signedInId) : "Aucun médecin connecté"}
              </p>
              <label className="block">
                <span className="mb-1 block font-semibold">
                  Motif de l’arrêt (facultatif)
                </span>
                <Textarea
                  value={stopReason}
                  onChange={(event) => setStopReason(event.target.value)}
                  className={CONFIRM_TEXTAREA}
                  rows={2}
                />
              </label>
              <p className="text-[#5c6571]">
                Cette action arrête le traitement et l’ajoute à l’historique ; elle ne supprime pas le médicament du dossier.
              </p>
            </div>
          )}
        </Modal>


      </section>
    </div>
  );
}
