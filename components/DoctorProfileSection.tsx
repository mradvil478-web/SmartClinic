"use client";
import { memberDisplayName } from "@/lib/member-display";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { ArrowLeft, UserRound, List, CalendarClock, Files, BarChart3, RotateCcw } from "lucide-react";
import { motion } from "framer-motion";
import { useSafeReducedMotion } from "@/lib/use-safe-reduced-motion";


/* My profile: identity, catalogues, availability, vitals, models and prescribing statistics. */
import { useCallback, useEffect, useRef, useState } from "react";

import {
  CABINET,
  availableNavIndex,
  dashboard,
  navLabel,
  permissionsOf,
  MEMBER_STATUS_LABEL,
  PERMISSIONS,
  type Member,
} from "@/lib/mock-data";
import { resolveAgendaSlot } from "@/lib/agenda-slots";
import { localAgendaStamp } from "@/lib/record-appointment";
import { useDashboard } from "@/lib/dashboard-context";
import { DEFAULT_VITAL_KEYS, VITAL_FIELDS } from "@/lib/vitals";
import { LearningPanel } from "./LearningPanel";
import { MemberAvatar } from "./MemberAvatar";
import { PrescriptionModels } from "./PrescriptionModels";
import { PrescriptionPrintPreferences } from "./PrescriptionPrintPreferences";
import { PageSizeSetting } from "./PageSizeSetting";
import { ProfileAccountDemo } from "./ProfileAccountDemo";
import { ExamModels } from "./ExamModels";
import { DoctorAbsences } from "./DoctorAbsences";
import { DoctorAvailability } from "./DoctorAvailability";
import { MedicalActs } from "./MedicalActs";
import { ClinicalCatalog } from "./ClinicalCatalog";
import { LabCatalog } from "./LabCatalog";
import { AllergenCatalog } from "./AllergenCatalog";
import { VitalReferenceInformation } from "./VitalReferenceInformation";
import { MedicineCatalog } from "./MedicineCatalog";

const LABEL =
  "font-text text-[12px] font-semibold uppercase leading-none tracking-[0.05em] text-[#5c6571]";
const PILL =
  "rounded-full bg-white px-[7px] py-[3px] font-text text-[12px] font-semibold leading-none tabular-nums text-[#5c626b] ring-inset ring-1 ring-[#e4e9f0]";
const CARD = "rounded-[10px] bg-[#f7f9fb] px-[13px] py-[11px]";

/** The subjects the page is cut into, in the order a doctor would set themselves up. */
const TABS = [
  {
    id: "identity",
    label: "Identité",
    note: "Vos coordonnées au cabinet et le détail de vos autorisations.",
  },
  {
    id: "referentials",
    label: "Référentiels",
    note: "Consultez les référentiels communs du cabinet.",
  },
  {
    id: "acts",
    label: "Actes et tarifs",
    note: "Gérez vos actes médicaux et leurs tarifs de facturation.",
  },
  {
    id: "availability",
    label: "Horaires de travail",
    note: "Définissez vos horaires hebdomadaires et la durée des rendez-vous.",
  },
  {
    id: "models",
    label: "Modèles",
    note: "Gérez vos modèles d’examen clinique, d’ordonnance et d’analyses biologiques.",
  },
  {
    id: "print",
    label: "Affichage et impression",
    note: "Réglez les lignes par page ainsi que le format et la couleur d’impression du cabinet.",
  },
  {
    id: "learning",
    label: "Statistiques",
    note: "Consultez les tendances de vos ordonnances : médicaments, diagnostics et posologies les plus utilisés.",
  },
] as const;

type TabId = (typeof TABS)[number]["id"];
const CATALOG_TABS = [
  { id: "catalog", label: "Catalogue clinique" },
  { id: "lab-catalog", label: "Catalogue des analyses" },
  { id: "medicine-catalog", label: "Médicaments" },
  { id: "allergen-catalog", label: "Allergènes" },
  { id: "vitals", label: "Constantes" },
] as const;
type CatalogTabId = (typeof CATALOG_TABS)[number]["id"];
const isCatalogTab = (value: string): value is CatalogTabId => CATALOG_TABS.some(item => item.id === value);

/** A labelled line of the identity card. */
function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline gap-[8px] border-b border-[#eef1f5] py-[6px] last:border-b-0 last:pb-0">
      <span className={`${LABEL} w-[86px] shrink-0`}>{label}</span>
      <span className="min-w-0 flex-1 font-text text-[13px] leading-[1.4] tracking-[-0.01em] text-[#232c44]">
        {value}
      </span>
    </div>
  );
}

export function DoctorProfileSection() {
  const { state, dispatch, me } = useDashboard();
  const reduceMotion = useSafeReducedMotion();
  const catalogTabsScroll = useRef<HTMLDivElement>(null);
  const modelTabsScroll = useRef<HTMLDivElement>(null);
  const [modelTab, setModelTab] = useState<"exam" | "prescription" | "lab">("exam");
  const actsTabGuard = useRef<((proceed: () => void) => boolean) | null>(null);
  const registerActsTabGuard = useCallback((guard: ((proceed: () => void) => boolean) | null) => { actsTabGuard.current = guard; }, []);
  const doctor = state.members.find((member) => member.id === state.profileId);
  /* the profile can be opened over a consultation or a record: the way back names what it covers */
  const section = state.consultId
    ? "Consultation"
    : state.treatmentId
      ? "Traitement chronique"
      : state.historyPatientId
        ? "Historique du patient"
        : state.preconsultId
          ? "Préconsultation"
          : state.recordId
            ? "Dossier patient"
            : navLabel(dashboard.nav[availableNavIndex(state.navIndex, me)]?.label) || "l’application";
  const [tab, setTab] = useState<TabId>(isCatalogTab(state.profileTab) ? "referentials" : state.profileTab as TabId);
  const [catalogTab, setCatalogTab] = useState<CatalogTabId>(isCatalogTab(state.profileTab) ? state.profileTab : "catalog");

  /* a profile opened for a subject opens on it — the pad sends a doctor to their modèles */
  useEffect(() => {
    setTab(isCatalogTab(state.profileTab) ? "referentials" : state.profileTab as TabId);
    if (isCatalogTab(state.profileTab)) setCatalogTab(state.profileTab);
  }, [state.profileId, state.profileTab]);

  useEffect(() => {
    if (tab !== "referentials") return;
    const bar = catalogTabsScroll.current;
    const selected = bar?.querySelector<HTMLElement>('[aria-selected="true"]');
    if (!bar || !selected) return;
    const bounds = bar.getBoundingClientRect(), target = selected.getBoundingClientRect();
    if (target.left < bounds.left) bar.scrollLeft += target.left - bounds.left;
    else if (target.right > bounds.right) bar.scrollLeft += target.right - bounds.right;
  }, [tab, catalogTab]);

  useEffect(() => {
    if (tab !== "models") return;
    const bar = modelTabsScroll.current;
    const selected = bar?.querySelector<HTMLElement>('[aria-selected="true"]');
    if (!bar || !selected) return;
    const bounds = bar.getBoundingClientRect(), target = selected.getBoundingClientRect();
    if (target.left < bounds.left) bar.scrollLeft += target.left - bounds.left;
    else if (target.right > bounds.right) bar.scrollLeft += target.right - bounds.right;
  }, [tab, modelTab]);

  /* Escape leaves the profile, back to the section it stood in for */
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !event.defaultPrevented && !document.querySelector('[role="dialog"], [role="alertdialog"]'))
        dispatch({ type: "profile", id: null });
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [dispatch]);

  if (!doctor) return null;

  const models = state.templates.filter(
    (template) => template.doctorId === doctor.id,
  ).length;
  const allowed = permissionsOf(doctor);
  /* Other practice members see only their identity and permissions. */
  const tabs =
    doctor.role === "doctor"
      ? TABS
      : TABS.filter((item) => item.id === "identity");
  const active = tabs.find((item) => item.id === tab) ?? tabs[0];
  const cabinet: typeof CABINET = state.cabinet;
  const room = state.rooms[doctor.id]?.trim();
  /* the morning as it stands: what is booked, who is waiting, and who is in a room */
  const morning = [
    {
      label: "Créneaux du jour",
      value: state.scheduleBookings.filter(
        (booking) => booking.doctorId === doctor.id && resolveAgendaSlot(booking.slotId)?.date === localAgendaStamp().slice(0, 10),
      ).length,
      note: "au planning",
    },
    {
      label: "En attente",
      value: state.queueChecked.filter(
        (entry) =>
          entry.doctorId === doctor.id &&
          !state.queueCalled.includes(entry.id) && !state.queueDone.includes(entry.id) && !state.queueCancelled.includes(entry.id),
      ).length,
      note: "arrivés, pas encore appelés",
    },
    {
      label: "Consultations terminées",
      value: state.consults.filter(
        (consult) => consult.doctorId === doctor.id && consult.finishedAt,
      ).length,
      note: "enregistrées aujourd’hui",
    },
  ];

  const status = MEMBER_STATUS_LABEL[doctor.status];

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col px-[15px] pb-[15px]">
      <section aria-label="Contenu du profil" tabIndex={0} className="scroll-thin flex min-h-0 flex-1 flex-col overflow-y-auto rounded-[12px] bg-white px-[22px] py-[20px] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#232c44]">
        <div className="flex flex-wrap items-center gap-[11px]">
          <button
            type="button"
            onClick={() => dispatch({ type: "profile", id: null })}
            aria-label={`Retour à ${section}`}
            className="clinical-touch flex size-[40px] shrink-0 items-center justify-center rounded-full bg-[#f1f4f8] text-[#232c44] transition-colors hover:bg-[#e6ebf2] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44]"
          >
            <ArrowLeft aria-hidden="true" className="size-[16px]" strokeWidth={1.75} />
          </button>
          <MemberAvatar member={doctor} size={42} className="bg-[#f7f9fb]" />
          <span className="min-w-0 flex-1">
            <h1 className="font-display text-[17px] font-medium leading-[1.3] tracking-[-0.004em] text-[#050616]">
              {memberDisplayName(doctor, state.signedInId)}{" "}
              {doctor.principal && (
                <span className="ml-[7px] rounded-full bg-navy px-[7px] py-[3px] align-middle font-text text-[12px] font-semibold uppercase leading-none tracking-[0.04em] text-[#e6eff9]">
                  Responsable
                </span>
              )}
            </h1>
            <p className="mt-[5px] break-words font-text text-[13px] leading-[1.4] tracking-[-0.01em] text-[#5c6571]">
              {doctor.unit} · {doctor.email} · {doctor.phone}
            </p>
          </span>
          <span
            className={`rounded-full px-[9px] py-[4px] font-text text-[12px] font-semibold leading-none ${
              doctor.status === "on-shift"
                ? "bg-lime text-[#315610]"
                : "bg-[#eef1f5] text-[#5c626b]"
            }`}
          >
            {status}
          </span>
        </div>

        <Tabs value={active.id} onValueChange={(value) => {
          if (!tabs.some((item) => item.id === value)) return;
          if (actsTabGuard.current && !actsTabGuard.current(() => setTab(value as TabId))) return;
          setTab(value as TabId);
        }} className="gap-0">
          <TabsList unstyled aria-label="Mon profil" className="mt-[14px] flex w-fit max-w-full flex-wrap gap-[2px] rounded-full bg-[#eef1f5] p-[3px]">
            {tabs.map((item) => {
              const on = item.id === active.id;
              const Icon = { identity: UserRound, referentials: Files, acts: List, availability: CalendarClock, models: Files, print: Files, learning: BarChart3 }[item.id];
              return (
                <TabsTrigger unstyled key={item.id} value={item.id} id={`profile-tab-${item.id}`} aria-controls={`profile-panel-${item.id}`}
                  className={`flex clinical-touch min-h-[40px] cursor-pointer items-center gap-[5px] rounded-full px-[13px] font-text text-[13px] font-semibold leading-none tracking-[-0.02em] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44] ${on ? "bg-navy text-[#e6eff9]" : "text-[#59626e] hover:bg-white/70 hover:text-[#2c3037]"}`}
                >
                  <Icon aria-hidden="true" className="size-[13px] shrink-0" strokeWidth={1.75} />
                  {item.label}
                  {item.id === "models" && <span className={`rounded-full px-[5px] py-[2px] font-text text-[12px] font-semibold leading-none tabular-nums ${on ? "bg-white/20 text-[#e6eff9]" : "bg-white text-[#5c626b]"}`}>{models}</span>}
                </TabsTrigger>
              );
            })}
          </TabsList>
          <motion.div key={active.id} initial={reduceMotion ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: reduceMotion ? 0 : 0.12 }} role="tabpanel" id={`profile-panel-${active.id}`} aria-labelledby={`profile-tab-${active.id}`} className="profile-content mt-[12px] flex flex-col gap-[9px]">
          <h2 className="sr-only">{active.label}</h2>
          <p className="font-text text-[13px] leading-[1.45] tracking-[-0.01em] text-[#5c6571]">
            {active.note}
          </p>

          {active.id === "referentials" && <Tabs value={catalogTab} onValueChange={value => { if (isCatalogTab(value)) setCatalogTab(value); }} className="min-w-0 gap-3">
            <div ref={catalogTabsScroll} className="scroll-thin max-w-full overflow-x-auto rounded-full">
            <TabsList unstyled aria-label="Référentiels" className="flex w-max gap-1 rounded-full bg-[#eef1f5] p-1">
              {CATALOG_TABS.map(item => <TabsTrigger unstyled key={item.id} value={item.id} id={`profile-tab-${item.id}`} aria-controls={`profile-panel-${item.id}`} className={`clinical-touch min-h-[40px] shrink-0 whitespace-nowrap rounded-full px-3 text-left text-[13px] font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44] ${catalogTab === item.id ? "bg-white text-[#172b4d] shadow-sm" : "text-[#59626e] hover:bg-white/70"}`}>{item.label}</TabsTrigger>)}
            </TabsList>
            </div>
            <div role="tabpanel" id={`profile-panel-${catalogTab}`} aria-labelledby={`profile-tab-${catalogTab}`} className="min-w-0">
              {catalogTab === "catalog" && <ClinicalCatalog />}
              {catalogTab === "lab-catalog" && <LabCatalog />}
              {catalogTab === "medicine-catalog" && <MedicineCatalog doctorId={doctor.id} />}
              {catalogTab === "allergen-catalog" && <AllergenCatalog />}
          {catalogTab === "vitals" &&
            (() => {
              const selected =
                state.doctorVitals[doctor.id] ?? DEFAULT_VITAL_KEYS;
              const editable =
                doctor.role === "doctor" && state.signedInId === doctor.id;
              return (
                <section
                  className={CARD}
                  aria-label="Préférences des constantes"
                >
                  <div className="flex flex-wrap items-center gap-[8px]">
                    <h3 className="font-text text-[12px] font-semibold text-[#050515]">
                      Constantes affichées
                    </h3>
                    <span className={PILL} aria-live="polite"><motion.span key={selected.length} initial={reduceMotion ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: reduceMotion ? 0 : 0.12 }}>{selected.length} sélectionnée{selected.length === 1 ? "" : "s"}</motion.span></span>
                    {editable && (
                      <Button
                        variant="outline"
                        size={null}
                        type="button"
                        onClick={() =>
                          dispatch({
                            type: "doctorVitals",
                            doctorId: doctor.id,
                            keys: DEFAULT_VITAL_KEYS,
                          })
                        }
                        className="ml-auto rounded-full bg-white px-[10px] py-[6px] font-text text-[12px] font-semibold text-[#232c44] ring-1 ring-inset ring-[#e4e9f0] hover:bg-[#eef2f7]"
                      >
                        <RotateCcw aria-hidden="true" className="size-[12px]" strokeWidth={1.75} />
                        Rétablir les valeurs par défaut
                      </Button>
                    )}
                  </div>
                  <p className="mt-[6px] font-text text-[13px] leading-[1.5] text-[#59626e]">
                    Ces constantes sont disponibles dans cette démonstration ; elles ne constituent pas un catalogue clinique exhaustif. Les mesures déjà enregistrées restent visibles même si elles ne sont plus sélectionnées. Les préférences sont conservées pendant la session.
                  </p>
                  {!editable && (
                    <p className="mt-[6px] font-text text-[13px] text-[#59626e]">
                      Seul le médecin connecté peut modifier ces préférences.
                    </p>
                  )}
                  <fieldset
                    disabled={!editable}
                    className="mt-[10px] grid grid-cols-1 gap-[6px] sm:grid-cols-2 lg:grid-cols-3"
                  >
                    <legend className="sr-only">Choisir les constantes</legend>
                    {VITAL_FIELDS.map((vital) => {
                      const on = selected.includes(vital.key);
                      return (
                        <label
                          key={vital.key}
                          htmlFor={`vital-pref-${vital.key}`}
                          className={`flex min-h-[44px] min-w-0 items-center gap-[9px] rounded-[8px] bg-white px-[10px] py-[9px] ring-1 ring-inset ${on ? "ring-[#b7cadf]" : "ring-[#e4e9f0]"}`}
                        >
                          <Checkbox
                            id={`vital-pref-${vital.key}`}
                            checked={on}
                            disabled={
                              !editable || (on && selected.length === 1)
                            }
                            onCheckedChange={() =>
                              dispatch({
                                type: "doctorVitals",
                                doctorId: doctor.id,
                                keys: on
                                  ? selected.filter((key) => key !== vital.key)
                                  : [...selected, vital.key],
                              })
                            }
                            className="size-[15px] rounded-[3px] border-[#8c99a9] shadow-none focus-visible:ring-2 focus-visible:ring-[#232c44]/50"
                          />
                          <span className="min-w-0 font-text text-[13px] font-semibold text-[#232c44]">
                            {vital.label}{" "}
                            <span className="font-normal text-[#59626e]">
                              {vital.unit}
                            </span>
                          </span>
                        </label>
                      );
                    })}
                  </fieldset>
                  <p className="mt-[7px] font-text text-[12px] text-[#59626e]">
                    Au moins une constante doit rester sélectionnée. Aucun seuil clinique n’est défini pour les mesures supplémentaires.
                  </p>
                  <VitalReferenceInformation />
                </section>
              );
            })()}

            </div>
          </Tabs>}
          {active.id === "print" && <div className="flex flex-col gap-3"><PageSizeSetting /><PrescriptionPrintPreferences /><section className="rounded-[10px] bg-[#f7f9fb] p-4" aria-labelledby="patient-print-fields-title"><h2 id="patient-print-fields-title" className="text-[14px] font-semibold text-[#152238]">Informations patient sur l’ordonnance</h2><p className="mt-2 text-[12px] leading-[1.5] text-[#59626e]">Ces informations ne sont imprimées que si elles sont disponibles. Le poids est celui de la consultation associée. Préférences personnelles pour cette session.</p>{([{field:'sex',label:'Imprimer le sexe du patient'},{field:'address',label:'Imprimer l’adresse du patient'},{field:'weight',label:'Imprimer le poids du patient'}] as const).map(({field,label}) => <label key={field} className="mt-3 flex min-h-[40px] cursor-pointer items-start gap-3 text-[13px] font-semibold text-[#232c44]"><Checkbox checked={state.doctorPrescriptionPatientFields[doctor.id]?.[field] ?? (field !== 'weight')} disabled={state.signedInId !== doctor.id || doctor.role !== 'doctor' || doctor.archived || !allowed.includes('prescriptions.issue')} onCheckedChange={value => dispatch({type:'doctorPrescriptionPatientField',doctorId:doctor.id,field,enabled:value === true})} />{label}</label>)}</section><section className="rounded-[10px] bg-[#f7f9fb] p-4" aria-labelledby="group-prescription-title"><h2 id="group-prescription-title" className="text-[14px] font-semibold text-[#152238]">Durées des ordonnances</h2><label className="mt-3 flex min-h-[40px] cursor-pointer items-start gap-3 text-[13px] font-semibold text-[#232c44]"><Checkbox checked={!!state.doctorGroupPrescriptionDurations[doctor.id]} disabled={state.signedInId !== doctor.id || doctor.role !== 'doctor' || doctor.archived || !allowed.includes('prescriptions.issue')} onCheckedChange={value => dispatch({type:'doctorGroupPrescriptionDurations',doctorId:doctor.id,enabled:value === true})} />Regrouper les médicaments de durée Qsp 3 mois avec une accolade</label><p className="mt-1 text-[12px] leading-[1.5] text-[#59626e]">Sur les ordonnances imprimées, seuls les médicaments de durée Qsp 3 mois sont rapprochés avec une seule indication. Les autres durées restent individuelles. Préférence personnelle valable pour cette session.</p></section></div>}
          {active.id === "acts" && <MedicalActs key={doctor.id} doctorId={doctor.id} registerTabGuard={registerActsTabGuard} />}

          {active.id === "availability" && (
            <><DoctorAvailability key={doctor.id} doctorId={doctor.id} /><DoctorAbsences key={`absence-${doctor.id}`} doctorId={doctor.id} /></>
          )}

          {active.id === "identity" && (
            <div className="grid grid-cols-1 gap-[9px] md:grid-cols-2">
              {doctor.id === state.signedInId && <ProfileAccountDemo member={doctor} />}
              <div className={CARD}>
                <h3 className="font-text text-[12px] font-semibold leading-none tracking-[-0.02em] text-[#050515]">
                  Votre identité
                </h3>
                <p className="mt-[5px] font-text text-[12px] leading-[1.4] tracking-[-0.01em] text-[#5c6571]">
                  {doctor.role === "doctor"
                    ? "Informations affichées par le cabinet et dans la page Équipe."
                    : "Informations affichées dans la page Équipe et sur vos documents professionnels."}
                </p>
                <div className="mt-[8px]">
                  <Row
                    label="Nom"
                    value={memberDisplayName(doctor, state.signedInId)}
                  />
                  <Row
                    label={doctor.role === "doctor" ? "Spécialité" : "Fonction"}
                    value={doctor.unit}
                  />
                  {doctor.role === "doctor" && <Row label="Numéro d’ordre" value={doctor.ordre || "Non renseigné"} />}
                  <Row label="Adresse e-mail professionnelle" value={doctor.email} />
                  <Row label="Téléphone" value={doctor.phone} />
                  <Row label="Depuis le" value={doctor.since} />
                  <Row
                    label="Aujourd’hui"
                    value={status + (doctor.principal ? " · responsable" : "")}
                  />
                </div>
              </div>

              <div className={CARD}>
                <h3 className="font-text text-[12px] font-semibold leading-none tracking-[-0.02em] text-[#050515]">
                  Votre lieu d’exercice
                </h3>
                <p className="mt-[5px] font-text text-[12px] leading-[1.4] tracking-[-0.01em] text-[#5c6571]">
                  {doctor.role === "doctor"
                    ? "La salle de consultation affichée sur le tableau d’appels et les coordonnées du cabinet."
                    : "Le cabinet où vous exercez : adresse et spécialités."}
                </p>
                <div className="mt-[8px]">
                  <Row
                    label="Salle de consultation"
                    value={
                      doctor.role === "doctor"
                        ? (room || "Aucune salle de consultation attribuée")
                        : "Les salles de consultation sont attribuées aux médecins"
                    }
                  />
                  <Row label="Cabinet" value={cabinet.name || "Non renseigné"} />
                  <Row label="Spécialités" value={cabinet.specialities.join(", ") || "Non renseignées"} />
                  <Row label="Adresse" value={cabinet.address || "Non renseignée"} />
                  <Row label="Ville" value={cabinet.city || "Non renseignée"} />
                </div>
                <p className="mt-[8px] font-text text-[12px] leading-[1.4] tracking-[-0.01em] text-[#5c6571]">
                  La salle de consultation est définie dans les paramètres du cabinet, sous « Salles de consultation » ; les coordonnées du cabinet figurent dans la rubrique « Cabinet ». Les images d’ordonnance sont fixes et se règlent séparément.
                </p>
              </div>

              <div className={`${CARD} md:col-span-2`}>
                <div className="flex flex-wrap items-center gap-[6px]">
                  <h3 className="font-text text-[12px] font-semibold leading-none tracking-[-0.02em] text-[#050515]">
                    Vos autorisations
                  </h3>
                  <span className={PILL}>
                    {allowed.length} sur {PERMISSIONS.length}
                  </span>
                  <span className="ml-auto font-text text-[12px] leading-none tracking-[-0.01em] text-[#5c6571]">
                    Lecture seule — le médecin responsable les gère dans Équipe et Autorisations
                  </span>
                </div>
                <ul className="mt-[9px] flex flex-wrap gap-[4px]">
                  {PERMISSIONS.map((permission) => {
                    const on = allowed.includes(permission.id);
                    return (
                      <li
                        key={permission.id}
                        className={`rounded-full px-[8px] py-[4px] font-text text-[12px] font-semibold leading-none tracking-[-0.02em] ${
                          on
                            ? "bg-white text-[#232c44] ring-inset ring-1 ring-[#e4e9f0]"
                            : "bg-[#f2f4f7] text-[#5c6571]"
                        }`}
                      >
                        <span>{permission.label}</span>
                        <span className="sr-only"> : {permission.hint}</span>
                      </li>
                    );
                  })}
                </ul>
              </div>

              {doctor.role === "doctor" && (
                <div className={`${CARD} md:col-span-2`}>
                  <div className="flex flex-wrap items-center gap-[6px]">
                    <h3 className="font-text text-[12px] font-semibold leading-none tracking-[-0.02em] text-[#050515]">
                      Votre activité du jour
                    </h3>
                    <span className="font-text text-[12px] leading-none tracking-[-0.01em] text-[#5c6571]">
                      Indicateurs de l’agenda et de la salle d’attente
                    </span>
                  </div>
                  <ul className="mt-[9px] grid grid-cols-2 gap-[6px] md:grid-cols-4">
                    {morning.map((item) => (
                      <li
                        key={item.label}
                        className="rounded-[8px] bg-white px-[10px] py-[9px] ring-inset ring-1 ring-[#e4e9f0]"
                      >
                        <span className="block font-text text-[12px] font-semibold uppercase leading-none tracking-[0.05em] text-[#5c6571]">
                          {item.label}
                        </span>
                        <span className="mt-[6px] block font-display text-[17px] font-medium leading-none tabular-nums tracking-[-0.004em] text-[#050616]">
                          {item.value}
                        </span>
                        <span className="mt-[5px] block font-text text-[12px] leading-none tracking-[-0.01em] text-[#5c6571]">
                          {item.note}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}

          {active.id === "models" && (
            <Tabs value={modelTab} onValueChange={value => { if (value === "exam" || value === "prescription" || value === "lab") setModelTab(value); }} className="min-w-0 gap-3">
              <div ref={modelTabsScroll} className="scroll-thin max-w-full overflow-x-auto rounded-full">
                <TabsList unstyled aria-label="Types de modèles" className="flex w-max gap-1 rounded-full bg-[#eef1f5] p-1">
                  {([{id:"exam", label:"Examen clinique"}, {id:"prescription", label:"Ordonnances"}, {id:"lab", label:"Analyses biologiques"}] as const).map(item => <TabsTrigger unstyled key={item.id} value={item.id} id={`model-tab-${item.id}`} aria-controls={`model-panel-${item.id}`} className={`clinical-touch min-h-[40px] shrink-0 whitespace-nowrap rounded-full px-3 text-left text-[13px] font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44] ${modelTab === item.id ? "bg-white text-[#172b4d] shadow-sm" : "text-[#59626e] hover:bg-white/70"}`}>{item.label}</TabsTrigger>)}
                </TabsList>
              </div>
              <div role="tabpanel" id="model-panel-exam" aria-labelledby="model-tab-exam" hidden={modelTab !== "exam"}>{doctor.role === "doctor" && <ExamModels doctorId={doctor.id} specialty={doctor.unit} />}</div>
              <div role="tabpanel" id="model-panel-prescription" aria-labelledby="model-tab-prescription" hidden={modelTab !== "prescription"}><PrescriptionModels doctorId={doctor.id} /></div>
              <div role="tabpanel" id="model-panel-lab" aria-labelledby="model-tab-lab" hidden={modelTab !== "lab"}>
              <div className="rounded-[10px] bg-[#f7f9fb] px-[13px] py-[11px]">
                <div className="flex items-baseline justify-between gap-[6px]">
                  <p className="font-text text-[12px] font-semibold uppercase leading-none tracking-[0.06em] text-[#5c6571]">
                    Modèles d’analyses biologiques
                  </p>
                  <span className="font-text text-[12px] text-[#5c6571]">
                    {
                      state.labTemplates.filter(
                        (item) => !item.doctorId || item.doctorId === doctor.id,
                      ).length
                    }{" "}
                    enregistrés
                  </span>
                </div>
                <ul className="mt-[8px] flex flex-col gap-[6px]">
                  {state.labTemplates
                    .filter(
                      (item) => !item.doctorId || item.doctorId === doctor.id,
                    )
                    .map((item) => (
                      <li
                        key={item.id}
                        className="flex items-center justify-between gap-[10px] rounded-[8px] bg-white px-[11px] py-[8px] ring-inset ring-1 ring-[#e4e9f0]"
                      >
                        <div className="min-w-0">
                          <p className="break-words font-text text-[13px] font-semibold text-[#0b1020]">
                            {item.title}{item.example ? " · Exemple préchargé" : ""}
                          </p>
                          <p className="mt-[2px] break-words font-text text-[12px] text-[#5c6571]">
                            {item.tests.join(" · ")}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            dispatch({ type: "labTemplateRemove", id: item.id })
                          }
                          className="shrink-0 cursor-pointer rounded-full px-[8px] py-[4px] font-text text-[12px] font-semibold text-[#9b1c1c] hover:bg-[#fdf0ee]"
                        >
                          Retirer
                        </button>
                      </li>
                    ))}
                </ul>
              </div>
              </div>
            </Tabs>
          )}

          {active.id === "learning" && (
            <LearningPanel doctorId={doctor.id} doctorName={memberDisplayName(doctor, state.signedInId)} />
          )}
          </motion.div>
        </Tabs>

        <p className="mt-auto pt-[14px] font-text text-[12px] leading-none tracking-[-0.01em] text-[#5c6571]">
          {tab === "referentials" && catalogTab === "medicine-catalog" ? "Fichier fourni · lecture seule · statut non vérifié" : tab === "referentials" && catalogTab === "vitals" ? "Préférences des constantes conservées pendant la session" : tab === "referentials" ? "Catalogue commun de démonstration · lecture seule" : tab === "models"
              ? `${models} modèle${models === 1 ? "" : "s"} de prescription`
              : tab === "learning"
                ? "Statistiques calculées · exemples fictifs et données de session"
                : tabs.length === 1
                  ? `${allowed.length} autorisations sur ${PERMISSIONS.length}`
                  : "Préférences conservées pendant la session"}

        </p>
      </section>
    </div>
  );
}
