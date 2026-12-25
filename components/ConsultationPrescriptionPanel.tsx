"use client";
import { X } from "lucide-react";
import { memberDisplayName } from "@/lib/member-display";
import { SearchSelect } from "./SearchSelect";
import { medicineFullDisplayName, prescriptionMedicineDisplayName } from "@/lib/medicine-display";
import { Printer, Save, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";


import { useEffect, useMemo, useState } from "react";

import {
  DIAGNOSES,
  SEED_MEDICINES,
  SOUCHES,
  fileOf,
  latestOf,
  runningOf,
  type ChronicTreatment,
  type Container,
} from "@/lib/mock-data";
import {
  useDashboard,
  type Medicine,
} from "@/lib/dashboard-context";
import {
  casesFromExpressResults,
  consultBook,
  customMedicineId,
} from "@/lib/learning";
import { PrescriptionSheet } from "./PrescriptionSheet";
import { ConsultationPrescriptionHistory } from "./ConsultationPrescriptionHistory";
import { SearchableSelect } from "./SearchableSelect";
import { isActiveFileMedicine } from "@/lib/active-medicine-policy";
import { useDoctorProtocols, protocolSupply } from "@/lib/use-doctor-protocols";
import { prescriptionSupply } from "./PrescriptionHistoryLines";
import { personalMedicineName } from "@/lib/personal-medicine";
import { PersonalMedicineDialog } from "./PersonalMedicineDialog";
import { useMedicineFile } from "@/lib/use-medicine-file";
import { isLocalDiagnosis } from "@/lib/clinical-catalog-extra";
import { diagnosisOptions } from "@/lib/clinical-catalog";
import { Modal } from "./Modal";

const CARD =
  "rounded-[10px] bg-[#f7f9fb] px-[14px] py-[12px] ring-inset ring-1 ring-[#eef2f7]";
const FIELD =
  "h-[40px] w-full rounded-[8px] border border-[#75808f] bg-white px-[9px] font-text text-[14px] leading-none text-[#0b1020] outline-none transition-colors focus:border-[#232c44] focus:ring-1 focus:ring-[#232c44]";
const HEADING =
  "font-text text-[12px] font-semibold uppercase leading-none tracking-[0.06em] text-[#5c6571]";
const LABEL =
  "font-text text-[12px] font-semibold uppercase leading-none tracking-[0.05em] text-[#5c6571]";

const isDurationQuantity = (value: string) =>
  /^\d+(?:[.,]\d+)?\s*(?:days?|months?|weeks?|years?|jours?|semaines?|mois|ans?)$/i.test(
    value.trim(),
  );

const displayDuration = (value: string) =>
  value.replace(
    /^(\d+(?:[.,]\d+)?)\s+(days?|months?|weeks?|years?)$/i,
    (_, n: string, unit: string) =>
      `${n} ${unit.toLowerCase().startsWith("day") ? (n === "1" ? "jour" : "jours") : unit.toLowerCase().startsWith("month") ? "mois" : unit.toLowerCase().startsWith("week") ? (n === "1" ? "semaine" : "semaines") : n === "1" ? "an" : "ans"}`,
  );

type QuantityUnit =
  | ""
  | "jours"
  | "mois"
  | "container"
  | "boxes"
  | "bottles"
  | "tubes"
  | "units";
const containerLabels: Record<Container, { one: string; many: string }> = {
  BOX: { one: "boîte", many: "boîtes" },
  BOTTLE: { one: "flacon", many: "flacons" },
  TUBE: { one: "tube", many: "tubes" },
  VIAL: { one: "flacon", many: "flacons" },
};
const customUnitLabels: Record<
  Exclude<QuantityUnit, "" | "jours" | "mois" | "container">,
  { one: string; many: string }
> = {
  boxes: { one: "boîte", many: "boîtes" },
  bottles: { one: "flacon", many: "flacons" },
  tubes: { one: "tube", many: "tubes" },
  units: { one: "unité", many: "unités" },
};

let lineSeq = 0;

export function ConsultationPrescriptionPanel({ consultationId }: { consultationId: string }) {
  const { state, dispatch, can } = useDashboard();
  const medicineFile = useMedicineFile();
  const consultation = state.consults.find((item) => item.id === consultationId);
  const patient = state.patients.find(
    (item) => item.id === consultation?.patientId,
  );
  const file = patient ? fileOf(patient) : undefined;
  const doctor = state.members.find(
    (member) => member.id === state.signedInId && member.role === "doctor",
  );
  const lines = consultation?.meds ?? [];
  const personalProducts = state.personalMedicines.filter(item => item.doctorId === state.signedInId && !item.archived).map(item => ({id: item.id, name: personalMedicineName(item), brand: item.brand || item.dci, searchFields: [item.dci, item.dosage, item.form, item.packaging], meta: "Ajout personnel · non vérifié", container: undefined}));
  const doctorProtocols = useDoctorProtocols(consultation?.doctorId);
  const personalAllowed = (id: string | undefined) => personalProducts.some(item => item.id === id);
  const canEdit = !!consultation && !consultation.finishedAt && consultation.doctorId === state.signedInId && can("prescriptions.issue");
  const canPrint = !!consultation && consultation.doctorId === state.signedInId && !!doctor && can("prescriptions.issue");
  const setLines: React.Dispatch<React.SetStateAction<Medicine[]>> = (update) => {
    const next = typeof update === "function" ? update(lines) : update;
    dispatch({ type: "consultPrescriptionSet", id: consultationId, lines: next });
  };
  const [personalDialogOpen, setPersonalDialogOpen] = useState(false);
  const [seedId, setSeedId] = useState("");
  const [searchChoiceId, setSearchChoiceId] = useState("");
  const [customMedicineName, setCustomMedicineName] = useState("");
  const [posology, setPosology] = useState("");
  const [count, setCount] = useState("");
  const [quantityUnit, setQuantityUnit] = useState<QuantityUnit>("");
  const [problem, setProblem] = useState("");
  const [printJob, setPrintJob] = useState<{
    mode: "plain" | "souches";
    n: number;
  } | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [pendingModel, setPendingModel] = useState<string | null>(null);
  const [editLine, setEditLine] = useState<{id:string;posology:string;quantity:string} | null>(null);
  const [pendingRunning, setPendingRunning] = useState(false);
  const [selectedRunning, setSelectedRunning] = useState<string[]>([]);
  const [modelDraft, setModelDraft] = useState<{
    name: string;
    diagnosis: string;
    problem: string;
  } | null>(null);

  /* A new patient starts with an empty sheet; the signed-in doctor is the prescriber. */
  useEffect(() => {
    if (!patient) return;
    setSeedId("");
    setSearchChoiceId("");
    setCustomMedicineName("");
    setPosology("");
    setCount("");
    setQuantityUnit("");
    setProblem("");
    setPrintJob(null);
    delete document.body.dataset.print;
    setConfirmClear(false);
    setPendingModel(null);
    setPendingRunning(false);
    setModelDraft(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [patient?.id]);

  /* the paper is on the page before the press — the same contract the visit's pad keeps */
  useEffect(() => {
    if (!printJob) return;
    let cancelled = false;
    let outer = 0;
    let inner = 0;
    let timer = 0;
    const faces = document.fonts?.ready ?? Promise.resolve();
    const images = Array.from(document.querySelectorAll<HTMLImageElement>(".print-sheet img[data-letterhead-image]"));
    const ready = Promise.all([faces, ...images.map((image) => image.decode())]);
    void ready.then(() => {
      if (cancelled) return;
      outer = requestAnimationFrame(() => {
        inner = requestAnimationFrame(() => {
          timer = window.setTimeout(() => {
            if (!cancelled) window.print();
          }, 50);
        });
      });
    }).catch(() => {
      if (!cancelled) dispatch({type: "toast", persistent: true, text: "Impossible de charger les images de l’ordonnance. Vérifiez-les dans les paramètres avant d’imprimer."});
    });
    return () => {
      cancelled = true;
      cancelAnimationFrame(outer);
      cancelAnimationFrame(inner);
      window.clearTimeout(timer);
    };
  }, [printJob]);

  useEffect(
    () => () => {
      delete document.body.dataset.print;
    },
    [],
  );

  const print = (mode: "plain" | "souches") => {
    if (!canPrint || lines.length === 0 || lines.some(line => !line.name.trim() || !line.posology.trim() || !line.quantity.trim())) return;
    document.body.dataset.print = mode;
    setPrintJob((job) => ({ mode, n: (job?.n ?? 0) + 1 }));
  };

  const learningCases = useMemo(() => {
    const person = (patientId: string) => {
      const subject = state.patients.find((item) => item.id === patientId);
      return {
        age: subject?.age ?? 0,
        sex: subject ? (fileOf(subject).sex ?? "") : "",
      };
    };
    return [
      ...consultBook(state.consults, person),
      ...casesFromExpressResults(state.results, person),
    ];
  }, [state.consults, state.patients, state.results]);
  if (!patient) return null;

  /* the treatment that never closes: a renewal starts from what is still running */
  const treatment: ChronicTreatment | undefined = state.treatments
    .filter((item) => item.patientId === patient.id)
    .sort((a, b) =>
      `${latestOf(b).date} ${latestOf(b).time}`.localeCompare(
        `${latestOf(a).date} ${latestOf(a).time}`,
      ),
    )[0];
  const running = treatment ? runningOf(treatment) : [];
  const learnedCustomMedicines = new Map<string, string>();
  learningCases.forEach((item) => {
    if (
      item.doctorId === doctor?.id &&
      item.medicineId.startsWith("custom:") &&
      item.medicineName
    )
      learnedCustomMedicines.set(item.medicineId, item.medicineName);
  });
  const addLine = (next: {
    medicineId: string;
    name: string;
    posology: string;
    quantity: string;
  }) => {
    setLines((held) => {
      if (
        next.medicineId &&
        held.some((line) => line.medicineId === next.medicineId)
      )
        return held;
      return [...held, { id: `ex-${++lineSeq}`, ...next }];
    });
  };

  const selectSearchMedicine = (
    medicineId: string,
    customName?: string,
  ) => {
    setSeedId(medicineId);
    setCustomMedicineName(
      customName ??
        personalProducts.find((item) => item.id === medicineId)?.name ??
        medicineFile.products.find((item) => item.id === medicineId)?.name ??
        SEED_MEDICINES.find((item) => item.id === medicineId)?.name ??
        learnedCustomMedicines.get(medicineId) ??
        "",
    );
    setPosology("");
    setCount("1");
    setQuantityUnit("boxes");
    const duplicate = lines.find((line) => line.medicineId === medicineId);
    setProblem(
      duplicate ? `${duplicate.name} figure déjà sur cette ordonnance.` : "",
    );
  };

  const addPrescriptionModel = (modelId: string) => {
    const model = state.templates.find(
      (template) =>
        template.id === modelId && template.doctorId === doctor?.id,
    );
    if (!model) return;
    const seen = new Set(lines.map((line) => line.medicineId));
    const additions: Medicine[] = [];
    for (const line of model.lines) {
      const medicine = SEED_MEDICINES.find(
        (item) => item.id === line.medicineId,
      );
      const name =
        line.medicineName ??
        medicineFile.products.find(item => item.id === line.medicineId)?.name ??
        medicine?.name ??
        learnedCustomMedicines.get(line.medicineId);
      if (!name || !isActiveFileMedicine(line.medicineId) || seen.has(line.medicineId)) continue;
      seen.add(line.medicineId);
      additions.push({ id: `ex-${++lineSeq}`, ...line, name });
    }
    setLines((held) => [
      ...held,
      ...additions.filter(
        (line) => !held.some((item) => item.medicineId === line.medicineId),
      ),
    ]);
    const excluded = model.lines.filter(line => !isActiveFileMedicine(line.medicineId)).length;
    dispatch({ type: "toast", text: `Modèle « ${model.name} » : ${additions.length} ligne(s) ajoutée(s)${excluded ? ` · ${excluded} médicament(s) non actif(s) ou non reconnu(s) exclu(s)` : ""}.` });
    setSearchChoiceId("");
    setSeedId("");
  };

  const selectSearchChoice = (choiceId: string) => {
    if (choiceId.startsWith("model:")) {
      setPendingModel(choiceId.slice("model:".length));
      return;
    }
    if (choiceId.startsWith("create:")) {
      const name = decodeURIComponent(choiceId.slice("create:".length));
      setSearchChoiceId(choiceId);
      selectSearchMedicine(customMedicineId(name), name);
      return;
    }
    if (choiceId.startsWith("medicine:")) {
      setSearchChoiceId(choiceId);
      selectSearchMedicine(choiceId.slice("medicine:".length));
    }
  };

  const runningEligible = (event: (typeof running)[number]) => !!event.name.trim() && (isActiveFileMedicine(event.medicineId) || personalProducts.some(item => item.id === event.medicineId && item.name === event.name));
  const selectableRunning = running.filter(event => runningEligible(event) && !lines.some(line => line.medicineId === event.medicineId));
  const selectableUnique = selectableRunning.filter((event, index, list) => list.findIndex(item => item.medicineId === event.medicineId) === index);
  const allRunningSelected = selectableUnique.length > 0 && selectableUnique.every(event => selectedRunning.includes(event.id));
  const bringRunning = () => {
    const seen = new Set(lines.map((line) => line.medicineId));
    const additions: Medicine[] = [];
    let already = 0;
    for (const event of running) {
      if (!selectedRunning.includes(event.id) || !runningEligible(event)) continue;
      if (seen.has(event.medicineId)) {
        already++;
        continue;
      }
      seen.add(event.medicineId);
      additions.push({
        id: `ex-${++lineSeq}`,
        medicineId: event.medicineId,
        name: event.name,
        posology: event.posology,
        quantity: event.duration,
      });
    }
    setLines((held) => [
      ...held,
      ...additions.filter(
        (line) => !held.some((item) => item.medicineId === line.medicineId),
      ),
    ]);
    dispatch({
      type: "toast",
      text: `${additions.length} ${additions.length === 1 ? "ligne ajoutée" : "lignes ajoutées"}${already ? ` · ${already} déjà sur l’ordonnance` : ""}`,
    });
  };

  const hasIncompleteLines = lines.some(
    (line) =>
      !line.name.trim() || !line.posology.trim() || !line.quantity.trim(),
  );
  const resetForm = () => {
    setSeedId("");
    setSearchChoiceId("");
    setCustomMedicineName("");
    setPosology("");
    setCount("");
    setQuantityUnit("");
    setProblem("");
  };
  const addSelectedMedicine = (event: React.FormEvent) => {
    event.preventDefault();
    const selectedSeed = SEED_MEDICINES.find((item) => item.id === seedId);
    const selectedFile = medicineFile.products.find((item) => item.id === seedId);
    const selectedPersonal = personalProducts.find(item => item.id === seedId);
    const name = selectedPersonal?.name ?? selectedFile?.name ?? selectedSeed?.name ?? customMedicineName.trim();
    if ((!isActiveFileMedicine(seedId) || !selectedFile) && !selectedPersonal) {
      setProblem("Choisissez un médicament actif du fichier ou un ajout personnel disponible.");
      return;
    }
    if (!seedId || !name) {
      setProblem("Choisissez ou créez un médicament dans la recherche.");
      return;
    }
    if (lines.some((line) => line.medicineId === seedId)) {
      setProblem(`${name} figure déjà sur cette ordonnance.`);
      return;
    }
    if (!posology.trim()) {
      setProblem("Indiquez la posologie.");
      return;
    }
    const amount = Number(count);
    if (!/^\d+$/.test(count) || !Number.isSafeInteger(amount) || amount < 1) {
      setProblem("Indiquez un nombre entier supérieur à zéro.");
      return;
    }
    if (!quantityUnit || (quantityUnit === "container" && !selectedSeed?.container)) {
      setProblem(
        "Choisissez une unité de durée ou le conditionnement du médicament.",
      );
      return;
    }
    const label =
      quantityUnit === "jours"
        ? amount === 1
          ? "jour"
          : "jours"
        : quantityUnit === "mois"
          ? "mois"
          : quantityUnit === "container"
            ? amount === 1
              ? containerLabels[selectedSeed!.container!].one
              : containerLabels[selectedSeed!.container!].many
            : amount === 1
              ? customUnitLabels[quantityUnit].one
              : customUnitLabels[quantityUnit].many;
    addLine({
      medicineId: seedId,
      name,
      posology: posology.trim(),
      quantity: `${amount} ${label}`,
    });
    dispatch({
      type: "toast",
      text: `${name} ajouté à l’ordonnance.`,
    });
    resetForm();
    requestAnimationFrame(() => {
      const search = document.getElementById(
        "consult-prescription-medicine",
      );
      search?.focus();
    });
  };


  /* the number this sheet will carry — the same rule the visit's pad keeps: past every number
     already handed out, and past the counter Settings set */
  const handedOut = state.consults.reduce(
    (highest, item) => Math.max(highest, item.serial ?? 0),
    0,
  );
  const serial = consultation?.serial ?? Math.max(state.prescription.next, handedOut + 1);

  const openModelDraft = () => {
    if (modelDraft) {
      setModelDraft(null);
      return;
    }
    setModelDraft({ name: "", diagnosis: "", problem: "" });
  };

  const saveAsModel = (event: React.FormEvent) => {
    event.preventDefault();
    if (!modelDraft || !doctor || lines.length === 0 || hasIncompleteLines)
      return;
    const name = modelDraft.name.trim();
    if (!name) {
      setModelDraft({ ...modelDraft, problem: "Saisissez un nom pour ce modèle." });
      return;
    }
    if (lines.some(line => !isActiveFileMedicine(line.medicineId))) { setModelDraft({ ...modelDraft, problem: "Retirez les médicaments non actifs ou non reconnus avant de créer un modèle." }); return; }
    if (!modelDraft.diagnosis) { setModelDraft({ ...modelDraft, problem: "Choisissez un diagnostic pour ce modèle." }); return; }
    const duplicate = state.templates.some(
      (template) =>
        template.doctorId === doctor.id &&
        template.name.toLocaleLowerCase() === name.toLocaleLowerCase(),
    );
    if (duplicate) {
      setModelDraft({
        ...modelDraft,
        problem: `Un modèle nommé « ${name} » existe déjà.`,
      });
      return;
    }
    dispatch({
      type: "templateSave",
      template: {
        id: `mt-consult-${Date.now()}`,
        doctorId: doctor.id,
        name,
        diagnosis: modelDraft.diagnosis,
        note: "",
        lines: lines.map((line) => ({
          medicineId: line.medicineId,
          medicineName: line.name,
          posology: line.posology,
          quantity: line.quantity,
        })),
      },
    });
    setModelDraft(null);
  };

  const printConsult = consultation ? { ...consultation, meds: lines, serial } : undefined;

  const medicineCatalog = [
    ...medicineFile.products.map(item => ({...item, container: item.container as Container | undefined})),
    ...personalProducts,

  ];
  const prescriptionSearchOptions = [
    ...medicineCatalog.map((medicine) => ({
      id: `medicine:${medicine.id}`,
      label: prescriptionMedicineDisplayName(medicine.name, medicine.id),
      meta: medicine.id.startsWith("personal:") ? "Ajout personnel · non vérifié" : "meta" in medicine && typeof medicine.meta === "string" ? medicineFullDisplayName(medicine.name, medicine.id) : medicineCatalog.some((item) => item.id === medicine.id && !item.container)
          ? "Médicament personnalisé"
          : "Médicament",
      searchBrand: medicine.brand,
      searchFields: medicine.searchFields,
    })),
    ...state.templates
      .filter((template) => template.doctorId === doctor?.id)
      .map((template) => ({
        id: `model:${template.id}`,
        label: template.name,
        meta: `Modèle · ${DIAGNOSES.find(item => item.code === template.diagnosis)?.label ?? template.diagnosis}`,
        note: `${template.lines.length} méd.`,
        keywords: template.note,
      })),
  ];
  const selectedMedicine = SEED_MEDICINES.find((item) => item.id === seedId);
  const selectedFile = medicineFile.products.find((item) => item.id === seedId);
  const selectedMedicineName = personalProducts.find(item => item.id === seedId)?.name ?? selectedFile?.name ?? selectedMedicine?.name ?? customMedicineName;
  const selectedMedicineAlreadyAdded = lines.some(
    (line) => line.medicineId === seedId,
  );
  const medicineReadiness = [!seedId || !selectedMedicineName.trim() ? "Choisissez un médicament." : false, seedId.startsWith("csv:") && !selectedFile && "Choisissez un médicament actif dans le fichier.", selectedMedicineAlreadyAdded && "Ce médicament figure déjà sur l’ordonnance.", !posology.trim() && "Indiquez la posologie.", (!/^\d+$/.test(count) || !Number.isSafeInteger(Number(count)) || Number(count) < 1) && "Indiquez un nombre entier supérieur à zéro.", (!quantityUnit || (quantityUnit === "container" && !selectedMedicine?.container)) && "Choisissez une unité valide."];
  const searchDetailPanel = (
    <form onSubmit={addSelectedMedicine} className="flex flex-col gap-[9px]">
      <p className="break-words font-text text-[13px] font-semibold leading-[1.3] text-[#232c44]">
        {prescriptionMedicineDisplayName(selectedMedicineName, seedId)}
      </p>
      {personalAllowed(seedId) && <p className="text-[12px] font-semibold text-[#79551c]">Ajout personnel · non vérifié. Vérifiez le produit avant prescription.</p>}
      <label className="flex flex-col gap-[4px]">
        <span className={LABEL}>Posologie</span>
        <input
          aria-label="Posologie"
          autoFocus
          value={posology}
          onChange={(event) => {
            setPosology(event.target.value);
            setProblem("");
          }}
          placeholder="Ex. : 1 gélule le matin"
          className={FIELD}
        />
      </label>
      <div>
        <p className={LABEL}>Durée / Quantité</p>
        <div className="mt-[4px] grid grid-cols-[minmax(55px,0.7fr)_minmax(100px,1.3fr)] gap-[5px]">
          <input
            aria-label="Nombre pour la durée ou la quantité"
            type="number"
            min="1"
            step="1"
            inputMode="numeric"
            value={count}
            onChange={(event) => {
              setCount(event.target.value);
              setProblem("");
            }}
            placeholder="Nombre"
            className={`${FIELD} clinical-touch min-h-[40px] min-w-0 text-[16px] sm:text-[14px]`}
          />
          <SearchSelect
            aria-label="Unité de durée ou de conditionnement"
            value={quantityUnit}
            onChange={(event) => {
              setQuantityUnit(event.target.value as QuantityUnit);
              setProblem("");
            }}
            className={`${FIELD} cursor-pointer`}
          >
            <option value="">Unité…</option>
            <option value="jours">Jours</option>
            <option value="mois">Mois</option>
            <option value="boxes">Boîtes</option>
            {selectedMedicine?.container ? (
              <option value="container">
                {containerLabels[selectedMedicine.container].many}
              </option>
            ) : customMedicineName ? (
              <>
                <option value="bottles">Flacons</option>
                <option value="tubes">Tubes</option>
                <option value="units">Unités</option>
              </>
            ) : null}
          </SearchSelect>
        </div>
      </div>
      {problem && (
        <p role="alert" className="font-text text-[12px] font-semibold text-[#9b1c1c]">
          {problem}
        </p>
      )}
      <button
        type="submit"
        disabled={medicineReadiness.some(Boolean)}
        className="clinical-touch min-h-[40px] cursor-pointer self-end rounded-full bg-navy px-[14px] font-text text-[12px] font-semibold leading-none text-[#f5fdff] hover:brightness-125 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0b1020] disabled:cursor-not-allowed disabled:opacity-50"
      >
        Insérer
      </button>
    </form>
  );

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col">
      {canEdit && <PersonalMedicineDialog open={personalDialogOpen} onClose={() => setPersonalDialogOpen(false)} doctorId={consultation.doctorId} fileProducts={medicineFile.fileProducts} onSaved={medicine => {setSearchChoiceId(`medicine:${medicine.id}`); selectSearchMedicine(medicine.id, personalMedicineName(medicine));}} />}
      <section className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-[12px] bg-white">
        {!canEdit && <p className="py-[8px] font-text text-[13px] text-[#5c6571]">Ordonnance en lecture seule.</p>}
        <div className="flex min-h-0 flex-1 flex-col">


        <div
          role="region"
          aria-label="Contenu de l’ordonnance"
          tabIndex={0}
          className="scroll-thin min-h-0 flex-1 overflow-y-auto overscroll-contain py-[14px] focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#232c44] md:overflow-hidden"
        >
          <div className="grid min-h-full gap-[12px] md:h-full md:min-h-0 md:grid-rows-[minmax(0,1fr)] md:grid-cols-[minmax(0,2fr)_minmax(250px,1fr)]">
            {/* the pad */}
            <div
              role="region"
              aria-label="Ordonnance et ajout de médicament"
              tabIndex={0}
              className="subtle-scroll min-w-0 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#232c44] md:min-h-0 md:overflow-y-auto md:overscroll-contain"
            >
              <div className="flex flex-col gap-[10px]">
                <div className="rounded-[10px] bg-[#f7f9fb] px-[14px] py-[12px] ring-inset ring-1 ring-[#eef2f7]">
                  <div className="flex flex-wrap items-center gap-[6px]">
                    <p className={HEADING}>Sur l’ordonnance</p>
                    <span className="font-text text-[12px] leading-none tabular-nums text-[#5c6571]">
                      {lines.length}{" "}
                      {lines.length === 1 ? "médicament" : "médicaments"} · {consultation?.serial === undefined ? "N° prévu " : "N°"}
                      {String(serial).padStart(7, "0")}
                    </span>
                    <span className="ml-auto flex max-w-full flex-wrap items-center justify-end gap-[5px]">
                      <button
                        type="button"
                        disabled={
                          lines.length === 0 ||
                          !canPrint ||
                          hasIncompleteLines
                        }
                        onClick={() => print("plain")}
                        className="clinical-touch min-h-[40px] flex cursor-pointer items-center gap-[4px] rounded-full bg-white px-[9px] py-[4px] font-text text-[12px] font-semibold leading-none text-[#232c44] ring-inset ring-1 ring-[#e4e9f0] transition-colors hover:bg-[#eef2f7] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44] disabled:cursor-not-allowed disabled:text-[#c3cad4]"
                      >
                        <Printer aria-hidden="true" className="size-[12px] shrink-0" strokeWidth={1.75} />
                        Imprimer
                      </button>
                      <button
                        type="button"
                        disabled={
                          lines.length === 0 ||
                          !canPrint ||
                          hasIncompleteLines
                        }
                        onClick={() => print("souches")}
                        aria-label="Imprimer 3 souches"
                        className="clinical-touch min-h-[40px] flex cursor-pointer items-center gap-[4px] rounded-full bg-white px-[9px] py-[4px] font-text text-[12px] font-semibold leading-none text-[#232c44] ring-inset ring-1 ring-[#e4e9f0] transition-colors hover:bg-[#eef2f7] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44] disabled:cursor-not-allowed disabled:text-[#c3cad4]"
                      >
                        <Printer aria-hidden="true" className="size-[12px] shrink-0" strokeWidth={1.75} />
                        Imprimer 3 souches
                      </button>
                      <button
                        type="button"
                        disabled={
                          !canEdit ||
                          lines.some(line => !isActiveFileMedicine(line.medicineId)) ||
                          lines.length === 0 ||
                          !doctor ||
                          !can("prescriptions.issue") ||
                          hasIncompleteLines
                        }
                        aria-label="Enregistrer modèle"
                        aria-expanded={!!modelDraft}
                        aria-controls="consult-prescription-model-form"
                        onClick={openModelDraft}
                        className={`clinical-touch min-h-[40px] flex cursor-pointer items-center gap-[4px] rounded-full px-[9px] py-[4px] font-text text-[12px] font-semibold leading-none ring-inset ring-1 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44] disabled:cursor-not-allowed disabled:text-[#c3cad4] ${modelDraft ? "bg-[#232c44] text-white ring-[#232c44]" : "bg-white text-[#232c44] ring-[#e4e9f0] hover:bg-[#eef2f7]"}`}
                      >
                        <Save aria-hidden="true" className="size-[12px] shrink-0" strokeWidth={1.75} />
                        Enregistrer modèle
                      </button>
                      <button
                        type="button"
                        disabled={!canEdit || lines.length === 0}
                        onClick={() => {  setConfirmClear(true); }}
                        aria-label="Effacer l’ordonnance"
                        className="clinical-touch min-h-[40px] flex cursor-pointer items-center gap-[4px] rounded-full bg-white px-[9px] py-[4px] font-text text-[12px] font-semibold leading-none text-[#232c44] ring-inset ring-1 ring-[#e4e9f0] transition-colors hover:bg-[#fde8e8] hover:text-[#9b1c1c] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44] disabled:cursor-not-allowed disabled:text-[#c3cad4] disabled:hover:bg-white disabled:hover:text-[#c3cad4]"
                      >
                        <Trash2 aria-hidden="true" className="size-[12px] shrink-0" strokeWidth={1.75} />
                        Effacer
                      </button>
                    </span>
                  </div>

                  {canEdit && lines.some(line => line.medicineId?.startsWith("personal:")) && <p className="mt-2 text-[12px] text-[#79551c]">Les ajouts personnels ne sont pas encore disponibles dans les modèles d’ordonnance.</p>}

                  <Modal
                    open={canEdit && !!modelDraft}
                    onClose={() => setModelDraft(null)}
                    labelledBy="consult-prescription-model-title"
                    title="Enregistrer un modèle d’ordonnance"
                    subtitle={`${lines.length} ${lines.length === 1 ? "ligne sera enregistrée" : "lignes seront enregistrées"} dans les modèles de ${doctor ? memberDisplayName(doctor, state.signedInId) : "ce médecin"}. L’ordonnance actuelle restera inchangée.`}
                    wide
                    allowPopovers
                    onSubmit={saveAsModel}
                    footer={<div className="flex w-full flex-wrap justify-end gap-2"><button type="button" onClick={() => setModelDraft(null)} className="clinical-touch min-h-[40px] rounded-full bg-[#f1f4f8] px-4 text-[13px] font-semibold text-[#232c44]">Annuler</button><button type="submit" disabled={!modelDraft?.name.trim() || hasIncompleteLines || !doctor} className="clinical-touch min-h-[40px] rounded-full bg-navy px-4 text-[13px] font-semibold text-white disabled:cursor-not-allowed disabled:opacity-40">Enregistrer le modèle</button></div>}
                  >
                    {canEdit && modelDraft && <div className="space-y-3 px-5 py-4">
                      <label className="block min-w-0">
                        <span className={LABEL}>Nom du modèle</span>
                        <input
                          data-autofocus
                          aria-label="Nom du modèle"
                          value={modelDraft.name}
                          onChange={(event) => setModelDraft({ ...modelDraft, name: event.target.value, problem: "" })}
                          placeholder="Ex. : diabète — traitement habituel"
                          className={`${FIELD} mt-1 w-full`}
                        />
                      </label>
                      <div className="min-w-0">
                        <label htmlFor="prescription-model-diagnosis" className={LABEL}>Diagnostic associé</label>
                        <SearchableSelect
                          id="prescription-model-diagnosis"
                          label="Diagnostic associé"
                          placeholder="Rechercher un diagnostic ou un code…"
                          options={diagnosisOptions(doctor?.unit, state.doctorLists[doctor?.id ?? ""]?.diagnoses ?? [])}
                          selected={[modelDraft.diagnosis]}
                          valueLabel={(() => { const diagnosis = DIAGNOSES.find(item => item.code === modelDraft.diagnosis); return diagnosis ? isLocalDiagnosis(diagnosis.code) ? diagnosis.label : `${diagnosis.code} · ${diagnosis.label}` : modelDraft.diagnosis; })()}
                          onSelect={(diagnosis) => setModelDraft({ ...modelDraft, diagnosis, problem: "" })}
                        />
                      </div>
                      {modelDraft.problem && <p role="alert" className="font-text text-[12px] font-semibold leading-[1.4] text-[#9b1c1c]">{modelDraft.problem}</p>}
                    </div>}
                  </Modal>

                  <div className="mt-3 rounded-[8px] bg-white px-3 py-3 ring-inset ring-1 ring-[#e4e9f0]">
                    <div className="flex min-w-0 flex-col gap-2 sm:flex-row sm:items-end">
                      <div className="min-w-0 flex-1">
                    <label htmlFor="consult-prescription-medicine" className={`${LABEL} block`}>Médicament ou modèle</label>
                    <div className="mt-[4px]"><SearchableSelect id="consult-prescription-medicine" label="Rechercher un médicament ou modèle" placeholder="Rechercher un médicament ou modèle…" options={prescriptionSearchOptions} onSelect={selectSearchChoice} protocolChoices={choice => { if (!choice.startsWith("medicine:")) return []; const id = choice.slice("medicine:".length); return doctorProtocols.map((protocol, index) => ({protocol,index})).filter(({protocol}) => protocol.medicineId === id && !!protocolSupply(protocol.supply)).map(({protocol,index}) => ({id:String(index),label:`${protocol.posology} · ${prescriptionSupply(protocol.supply)}`,meta:`${protocol.source === "demo" ? "Exemple fictif" : "Session"} · ${protocol.support} prescription${protocol.support === 1 ? "" : "s"}`})); }} onProtocol={(choice, index) => { const id = choice.slice("medicine:".length); const protocol = doctorProtocols[Number(index)]; const medicine = medicineCatalog.find(item => item.id === id); if (!canEdit || !protocol || protocol.medicineId !== id || !protocolSupply(protocol.supply) || !medicine || !(isActiveFileMedicine(id) || personalAllowed(id))) return; if (lines.some(item => item.medicineId === id)) {dispatch({type:"toast",text:"Ce médicament figure déjà sur l’ordonnance."});return;} addLine({medicineId:id,name:medicine.name,posology:protocol.posology,quantity:protocol.supply}); dispatch({type:"toast",text:`Protocole ajouté · ${protocol.source === "demo" ? "exemple fictif" : "session"} · vérifiez et adaptez au patient.`}); }} valueLabel={searchChoiceId && selectedMedicineName ? prescriptionMedicineDisplayName(selectedMedicineName, seedId) : undefined} searchOnly maxResults={50} disabled={!canEdit || medicineFile.loading || medicineFile.error} /></div>
                    {medicineFile.loading && <p role="status" className="text-[12px]">Chargement du fichier médicaments…</p>}
                    {medicineFile.error && <p role="alert" className="text-[12px] text-[#9b1c1c]">Fichier médicaments indisponible. Rouvrez la consultation pour réessayer.</p>}
                      </div>
                    {canEdit && <button type="button" onClick={() => setPersonalDialogOpen(true)} className="clinical-touch min-h-[40px] shrink-0 rounded-full bg-white px-3 text-[12px] font-semibold text-[#232c44] ring-1 ring-inset ring-[#ccd7e3] hover:bg-[#eef2f7] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44]">Ajouter un médicament personnel</button>}
                    </div>
                    {canEdit && (searchChoiceId.startsWith("medicine:") || searchChoiceId.startsWith("create:")) && <div className="mt-3 border-t border-[#e4e9f0] pt-3">{searchDetailPanel}</div>}
                  </div>

                  {lines.length === 0 ? (
                    <div className="mt-3 rounded-[8px] border border-dashed border-[#cbd7e4] bg-white px-4 py-4 text-center">
                      <p className="text-[13px] font-semibold text-[#344054]">Aucun médicament ajouté</p>
                      <p className="mt-1 text-[12px] leading-[1.45] text-[#59626e]">Recherchez un médicament ou un modèle ci-dessus{running.length ? ", ou vérifiez le traitement chronique avant de l’ajouter" : ""}.</p>
                    </div>
                  ) : (
                    <>
                      <ol
                        aria-label="Médicaments prescrits"
                        tabIndex={0}
                        className="subtle-scroll mt-[8px] flex flex-col gap-[4px] focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#232c44] "
                      >
                        {lines.map((line, index) => (
                          <li
                            key={line.id}
                            className="flex flex-wrap items-start gap-[8px] rounded-[7px] bg-white px-[9px] py-[7px] ring-inset ring-1 ring-[#e4e9f0]"
                          >
                            <span className="w-[12px] shrink-0 text-right font-text text-[12px] font-semibold leading-none tabular-nums text-[#5c6571]">
                              {index + 1}.
                            </span>
                            <span className="min-w-[120px] flex-1">
                              <span className="block break-words font-text text-[13px] font-semibold leading-[1.4] tracking-[-0.01em] text-[#232c44]">
                                {prescriptionMedicineDisplayName(line.name, line.medicineId)}
                              </span>
                              <span className="mt-[4px] block whitespace-pre-wrap break-words font-text text-[12px] leading-[1.4] tracking-[-0.01em] text-[#5c6571]">
                                {line.medicineId?.startsWith("personal:") ? <span className="mb-1 block font-semibold text-[#925914]">Ajout personnel · non vérifié{state.personalMedicines.some(item => item.id === line.medicineId && item.archived) ? " · retiré du référentiel personnel" : ""}.</span> : !isActiveFileMedicine(line.medicineId) && <span className="mb-1 block font-semibold text-[#925914]">Médicament historique non actif ou non reconnu dans le fichier actuel.</span>}
                                {line.posology}
                              </span>
                            </span>
                            <span className="ml-auto flex max-w-full items-start gap-[4px]">
                              <span className="max-w-[120px] whitespace-pre-wrap break-words px-[4px] py-[4px] font-text text-[12px] leading-[1.4] text-[#59626e]">
                                {line.quantity
                                  ? `${isDurationQuantity(line.quantity) ? "Qsp " : ""}${displayDuration(line.quantity)}`
                                  : "Durée / quantité non renseignée"}
                              </span>
                              <button type="button" disabled={!canEdit} aria-label={`Modifier ${prescriptionMedicineDisplayName(line.name, line.medicineId)} sur l’ordonnance`} onClick={() => setEditLine({id:line.id,posology:line.posology,quantity:line.quantity})} className="clinical-touch min-h-[40px] rounded-full px-2 text-[12px] font-semibold text-[#232c44] hover:bg-[#eef2f7] disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2">Modifier</button>
                              <button
                                type="button"
                                disabled={!canEdit}
                                aria-label={`Retirer ${prescriptionMedicineDisplayName(line.name, line.medicineId)} de l’ordonnance`}
                                onClick={() => {
                                  setLines((held) =>
                                    held.filter((item) => item.id !== line.id),
                                  );
                                }}
                                className="clinical-touch grid min-h-[40px] min-w-[40px] shrink-0 cursor-pointer place-items-center rounded-full text-[#5c6571] transition-colors disabled:cursor-not-allowed disabled:opacity-40 hover:bg-[#fde2e1] hover:text-[#9b1c1c] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44]"
                              >
                                <X aria-hidden="true" className="size-[12px] shrink-0" strokeWidth={1.8} />
                              </button>
                            </span>
                          </li>
                        ))}
                      </ol>
                    </>
                  )}
                </div>
              </div>
            </div>
            {/* Traitement et historique restent dans la colonne de droite. */}
            <div
              role="region"
              aria-label="Traitement chronique et modèles d’ordonnance"
              tabIndex={0}
              className="subtle-scroll min-w-0 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#232c44] md:min-h-0 md:overflow-y-auto md:overscroll-contain"
            >
              <div className="flex flex-col gap-[8px]">
                {running.length > 0 && (
                  <div className={CARD}>
                    <div className="flex flex-wrap items-baseline gap-[6px]">
                      <p className={HEADING}>Traitement chronique</p>
                      <span className="ml-auto font-text text-[12px] leading-none tabular-nums text-[#5c6571]">
                        {running.length} dans le traitement
                      </span>
                    </div>
                    <ol className="mt-[7px] flex flex-col gap-[6px]">
                      {running.map((event, index) => {
                        const duration = event.duration.trim();
                        const isDuration =
                          event.supply?.mode === "duration" ||
                          (!event.supply &&
                            /^(?:\d+(?:[.,]\d+)?\s*)(?:days?|weeks?|months?|years?|jours?|semaines?|mois|ans?)$/i.test(
                              duration,
                            ));
                        return (
                          <li
                            key={event.id}
                            className="rounded-[7px] bg-white px-[9px] py-[7px] font-text text-[12px] leading-[1.4] text-[#232c44]"
                          >
                            <div className="flex flex-wrap items-baseline gap-x-[6px] gap-y-[2px]">
                              <span className="font-semibold">
                                {index + 1}.
                              </span>
                              <span className="min-w-0 flex-1 break-words font-semibold">
                                {prescriptionMedicineDisplayName(event.name, event.medicineId)}
                              </span>
                              {duration && (
                                <span className="font-semibold text-[#5c626b]">
                                  {isDuration
                                    ? `Qsp ${displayDuration(duration)}`
                                    : duration}
                                </span>
                              )}
                            </div>
                            <p className="mt-[3px] break-words text-[#59626e]">
                              {event.posology || "Posologie non renseignée"}
                            </p>
                          </li>
                        );
                      })}
                    </ol>
                    <button
                      type="button"
                      disabled={!canEdit}
                      onClick={() => { setSelectedRunning([]); setPendingRunning(true); }}
                      className="mt-[8px] clinical-touch min-h-[40px] cursor-pointer disabled:cursor-not-allowed disabled:opacity-40 rounded-full bg-white px-[10px] py-[5px] font-text text-[12px] font-semibold leading-none text-[#232c44] ring-inset ring-1 ring-[#e4e9f0] transition-colors hover:bg-[#eef2f7] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44]"
                    >
                      Renouveler le traitement chronique
                    </button>
                  </div>
                )}
                {consultation && <div className="mt-3"><ConsultationPrescriptionHistory current={consultation} canEdit={canEdit} /></div>}
              </div>
            </div>
          </div>
        </div>

        {(hasIncompleteLines || !doctor || !can("prescriptions.issue")) && (
          <p className="shrink-0 border-t border-[#eef1f5] pt-[12px] font-text text-[12px] leading-[1.4] tracking-[-0.01em] text-[#5c6571]">
            {hasIncompleteLines
              ? "Complétez la posologie et la durée ou la quantité de chaque ligne avant d’imprimer ou d’enregistrer comme modèle."
              : "Un médecin connecté et autorisé à prescrire est requis."}
          </p>
        )}
        </div>
      </section>

      <Modal open={!!editLine} onClose={() => setEditLine(null)} labelledBy="edit-prescription-line-title" title="Modifier les consignes" subtitle="Vérifiez et adaptez les consignes au patient." onSubmit={event => {event.preventDefault(); if (!editLine || !canEdit || !editLine.posology.trim() || !protocolSupply(editLine.quantity)) return; setLines(held => held.map(line => line.id === editLine.id ? {...line,posology:editLine.posology.trim(),quantity:editLine.quantity.trim().replace(/^qsp\s+/i, "")} : line)); setEditLine(null);}} footer={<div className="flex flex-wrap justify-end gap-2"><button type="button" onClick={() => setEditLine(null)} className="clinical-touch min-h-[40px] rounded-full bg-[#f1f4f8] px-4 text-[13px] font-semibold text-[#232c44]">Annuler</button><button type="submit" disabled={!editLine?.posology.trim() || !protocolSupply(editLine?.quantity ?? "")} className="clinical-touch min-h-[40px] rounded-full bg-navy px-4 text-[13px] font-semibold text-white disabled:opacity-40">Enregistrer</button></div>}><div className="space-y-3 px-5 py-4"><label className="block text-[13px] font-semibold text-[#232c44]">Posologie<input data-autofocus value={editLine?.posology ?? ""} onChange={e => setEditLine(current => current && {...current,posology:e.target.value})} className={`${FIELD} mt-1 w-full`} /></label><label className="block text-[13px] font-semibold text-[#232c44]">Durée ou quantité<input value={editLine?.quantity ?? ""} onChange={e => setEditLine(current => current && {...current,quantity:e.target.value})} className={`${FIELD} mt-1 w-full`} /></label><p className="text-[12px] text-[#59626e]">Indiquez un nombre entier et une unité : jours, mois, boîtes, flacons, tubes ou ampoules.</p></div></Modal>
      <Modal open={pendingRunning} onClose={() => setPendingRunning(false)} labelledBy="confirm-running-medicines" title="Renouveler le traitement chronique" subtitle="Choisissez les traitements à renouveler. Vérifiez le produit, sa disponibilité et sa posologie avant ajout." footer={<div className="flex flex-wrap justify-end gap-2"><button type="button" onClick={() => setPendingRunning(false)} className="clinical-touch min-h-[40px] rounded-full bg-[#f1f4f8] px-4 text-[13px] font-semibold text-[#232c44]">Annuler</button><button type="button" disabled={!selectedRunning.some(id => selectableRunning.some(event => event.id === id))} onClick={() => { bringRunning(); setPendingRunning(false); }} className="clinical-touch min-h-[40px] rounded-full bg-navy px-4 text-[13px] font-semibold text-white disabled:cursor-not-allowed disabled:opacity-40">J’ai vérifié, ajouter la sélection</button></div>}>
        <div className="px-5 py-4 text-[13px] leading-[1.5] text-[#232c44]">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2"><p role="status" aria-live="polite" className="rounded-full bg-[#f1f4f8] px-3 py-[7px] text-[12px] font-semibold text-[#344054]">{selectedRunning.length} sélectionné{selectedRunning.length === 1 ? "" : "s"}</p><button type="button" disabled={!selectableRunning.length} onClick={() => { if (allRunningSelected) { setSelectedRunning([]); return; } setSelectedRunning(selectableUnique.map(event => event.id)); }} className="clinical-touch min-h-[40px] rounded-full bg-[#f1f4f8] px-3 font-semibold text-[#232c44] disabled:opacity-40">{allRunningSelected ? "Tout désélectionner" : "Tout sélectionner"}</button></div>
          <fieldset><legend className="sr-only">Traitements à ajouter à l’ordonnance</legend><ul className="space-y-2">{running.map(event => {
            const eligible = runningEligible(event);
            const already = lines.some(line => line.medicineId === event.medicineId);
            const duplicate = selectedRunning.some(id => id !== event.id && running.some(other => other.id === id && other.medicineId === event.medicineId));
            const disabled = !eligible || already || duplicate;
            const selected = selectedRunning.includes(event.id);
            return <li key={event.id}><label className={`flex items-start gap-3 rounded-[9px] border border-transparent p-3 ring-1 ring-inset ring-[#e4e9f0] transition-colors ${disabled ? "bg-[#f5f6f8] text-[#59626e]" : selected ? "cursor-pointer bg-[#f2f5fa] ring-[#8190a5]" : "cursor-pointer bg-white hover:bg-[#f8fafc]"}`}><input type="checkbox" checked={selected} disabled={disabled} onChange={e => setSelectedRunning(current => e.target.checked ? [...current,event.id] : current.filter(id => id !== event.id))} className="mt-1 size-4 shrink-0 accent-[#172b4d] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44]"/><span className="min-w-0 flex-1 break-words"><span className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1"><strong className="min-w-0 break-words">{prescriptionMedicineDisplayName(event.name,event.medicineId)}</strong><strong className="break-words">{prescriptionSupply(event.duration) || "Durée ou quantité non renseignée"}</strong></span><strong className="mt-1 block whitespace-pre-wrap break-words">{event.posology || "Posologie non renseignée"}</strong>{!eligible ? <span className="block mt-1 font-semibold text-[#805827]">Non actif, retiré ou non reconnu : exclu</span> : already ? <span className="block mt-1 font-semibold text-[#59626e]">Déjà sur l’ordonnance</span> : duplicate ? <span className="block mt-1 font-semibold text-[#59626e]">Ce médicament est déjà sélectionné</span> : event.medicineId.startsWith("personal:") ? <span className="block mt-1 font-semibold text-[#805827]">Ajout personnel · non vérifié</span> : null}</span></label></li>;
          })}</ul></fieldset>
        </div>
      </Modal>
      <Modal open={!!pendingModel} onClose={() => setPendingModel(null)} labelledBy="confirm-model-medicines" title="Vérifier les médicaments du modèle" subtitle="Seuls les médicaments actifs selon le fichier seront ajoutés. Vérifiez chaque produit, sa disponibilité et sa posologie." footer={<div className="flex flex-wrap justify-end gap-2"><button type="button" onClick={() => setPendingModel(null)} className="clinical-touch min-h-[40px] rounded-full bg-[#f1f4f8] px-4 text-[13px] font-semibold text-[#232c44]">Annuler</button><button type="button" onClick={() => { if (pendingModel) addPrescriptionModel(pendingModel); setPendingModel(null); }} className="clinical-touch min-h-[40px] rounded-full bg-navy px-4 text-[13px] font-semibold text-white">J’ai vérifié, ajouter le modèle</button></div>}>
        <div className="px-5 py-4 text-[13px] leading-[1.5] text-[#232c44]">Vérifiez chaque ligne et ses indications avant d’ajouter ce modèle :<ul className="mt-2 list-disc pl-5">{state.templates.find(item => item.id === pendingModel && item.doctorId === doctor?.id)?.lines.map((line, index) => <li key={index}>{prescriptionMedicineDisplayName(line.medicineName ?? SEED_MEDICINES.find(item => item.id === line.medicineId)?.name ?? line.medicineId, line.medicineId)} · {line.posology} · {line.quantity}{!isActiveFileMedicine(line.medicineId) && <strong> · non actif ou non reconnu : exclu</strong>}</li>)}</ul></div>
      </Modal>
      <Modal
        open={confirmClear}
        onClose={() => setConfirmClear(false)}
        labelledBy="clear-prescription-title"
        title="Effacer les médicaments de l’ordonnance en cours ?"
        subtitle="Toutes les lignes de médicaments de cette ordonnance seront supprimées."
        footer={
          <div className="flex w-full flex-col gap-[8px] sm:flex-row sm:justify-end">
            <button
              type="button"
              data-autofocus
              onClick={() => setConfirmClear(false)}
              className="clinical-touch min-h-[40px] cursor-pointer rounded-full bg-[#f1f4f8] px-[14px] py-[8px] font-text text-[13px] font-semibold text-[#232c44] hover:bg-[#e6ebf2] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44]"
            >
              Annuler
            </button>
            <button
              type="button"
              onClick={() => {
                setLines([]);
                resetForm();
                setModelDraft(null);
                setConfirmClear(false);
              }}
              className="clinical-touch min-h-[40px] cursor-pointer rounded-full bg-[#9b1c1c] px-[14px] py-[8px] font-text text-[13px] font-semibold text-white hover:bg-[#7f1717] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9b1c1c]"
            >
              Effacer les médicaments
            </button>
          </div>
        }
      >
        <p className="px-[20px] py-[16px] font-text text-[13px] leading-[1.5] text-[#5c626b]">
          Cette action est irréversible. Le traitement chronique et les
          documents existants du patient ne seront pas modifiés.
        </p>
      </Modal>

      {lines.length > 0 && canPrint && (
        <>
          <PrescriptionSheet
            consult={printConsult!}
            patient={patient}
            file={file}
            paper={state.prescription.paper}
            ink={state.prescription.ink}
            letterhead={state.prescription}
            groupDurations={!!state.doctorGroupPrescriptionDurations[consultation.doctorId]}
            patientFields={state.doctorPrescriptionPatientFields[consultation.doctorId]}
            cabinet={state.cabinet}
            last
          />
          {SOUCHES.map((souche, index) => (
            <PrescriptionSheet
              key={souche.id}
              consult={printConsult!}
              patient={patient}
              file={file}
              paper={state.prescription.paper}
              ink={state.prescription.ink}
              letterhead={state.prescription}
              groupDurations={!!state.doctorGroupPrescriptionDurations[consultation.doctorId]}
              patientFields={state.doctorPrescriptionPatientFields[consultation.doctorId]}
              cabinet={state.cabinet}
              souche={souche}
              last={index === SOUCHES.length - 1}
            />
          ))}
        </>
      )}
    </div>
  );
}
