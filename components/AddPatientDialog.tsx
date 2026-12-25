"use client";
import { useEffect, useRef, useState } from "react";
import { useDashboard } from "@/lib/dashboard-context";
import { isPatientSex } from "@/lib/patient-sex";
import { memberDisplayName } from "@/lib/member-display";
import { initialReferringDoctor } from "@/lib/patient-referring-doctor";
import { fileOf, type PracticeRelationship } from "@/lib/mock-data";
import { Field, Modal } from "./Modal";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { DatePicker } from "./DatePicker";
import { SearchSelect } from "./SearchSelect";
import { FIELD, LABEL, TRACK, TRACK_ITEM, TRACK_OFF, TRACK_ON } from "./form";

type Fields = {
  firstName: string;
  lastName: string;
  dob: string;
  sex: string;
  phone: string;
  email: string;
  blood: string;
  doctorId: string;
  practiceRelationship: PracticeRelationship;
};
type Errors = Partial<Record<keyof Fields, string>>;
const EMPTY: Fields = {
  firstName: "",
  lastName: "",
  dob: "",
  sex: "",
  phone: "",
  email: "",
  blood: "",
  doctorId: "",
  practiceRelationship: "new",
};
const RELATIONSHIPS: { id: PracticeRelationship; label: string; description: string }[] = [
  { id: "new", label: "Nouveau", description: "Première prise en charge au cabinet." },
  { id: "known", label: "Déjà suivi", description: "Patient déjà connu et pris en charge au cabinet ; cela ne signifie pas qu’un rendez-vous est à prévoir." },
];
function localToday() {
  const now = new Date();
  return [String(now.getFullYear()).padStart(4, "0"), String(now.getMonth() + 1).padStart(2, "0"), String(now.getDate()).padStart(2, "0")].join("-");
}
function ageFrom(dob: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dob)) return null;
  const [year, month, day] = dob.split("-").map(Number);
  const born = new Date(0);
  born.setHours(0, 0, 0, 0);
  born.setFullYear(year, month - 1, day);
  if (
    year < 1 ||
    born.getFullYear() !== year ||
    born.getMonth() !== month - 1 ||
    born.getDate() !== day
  )
    return null;
  const now = new Date();
  if (born > now) return null;
  return (
    now.getFullYear() -
    year -
    (now.getMonth() + 1 < month ||
    (now.getMonth() + 1 === month && now.getDate() < day)
      ? 1
      : 0)
  );
}
function validate(fields: Fields): Errors {
  const errors: Errors = {};
  if (!fields.firstName.trim()) errors.firstName = "Saisissez le prénom du patient.";
  if (!fields.lastName.trim()) errors.lastName = "Saisissez le nom du patient.";
  if (!fields.dob || ageFrom(fields.dob) === null)
    errors.dob = "Saisissez une date de naissance valide, non future.";
  if (!isPatientSex(fields.sex)) errors.sex = "Sélectionnez le sexe du patient.";
  const phone = fields.phone.trim();
  if (
    phone &&
    (!/^\+?[\d\s().-]+$/.test(phone) ||
      phone.replace(/\D/g, "").length < 7 ||
      phone.replace(/\D/g, "").length > 15)
  )
    errors.phone = "Vérifiez le format du numéro de téléphone.";
  if (
    fields.email.trim() &&
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(fields.email.trim())
  )
    errors.email = "Vérifiez le format de l’adresse e-mail.";
  return errors;
}
const normalize = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase()
    .replace(/\s+/g, " ")
    .trim();

export function AddPatientDialog() {
  const { state, dispatch, can } = useDashboard();
  const open = state.patientDialogOpen;
  const [fields, setFields] = useState<Fields>(EMPTY);
  const initialFields = useRef<Fields>(EMPTY);
  const [errors, setErrors] = useState<Errors>({});
  const [reviewing, setReviewing] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const previousFocus = useRef<HTMLElement | null>(null);
  const keepEditing = useRef<HTMLButtonElement>(null);
  const duplicateNotice = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (reviewing) duplicateNotice.current?.focus();
  }, [reviewing]);
  const dirty = JSON.stringify(fields) !== JSON.stringify(initialFields.current);
  useEffect(() => {
    if (open) {
      const defaults = { ...EMPTY, doctorId: initialReferringDoctor(state.members, state.signedInId) };
      initialFields.current = defaults;
      setFields(defaults);
      setErrors({});
      setReviewing(false);
      setConfirmDiscard(false);
    }
  }, [open]);
  useEffect(() => {
    if (!open || !dirty) return;
    const before = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", before);
    return () => window.removeEventListener("beforeunload", before);
  }, [open, dirty]);
  const close = () => {
    if (dirty) {
      previousFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      setConfirmDiscard(true);
      return;
    }
    dispatch({ type: "patientDialog", open: false });
  };
  const set = <K extends keyof Fields>(key: K, value: Fields[K]) => {
    setFields((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => ({ ...prev, [key]: undefined }));
    setReviewing(false);
  };
  const fullName = normalize(`${fields.firstName} ${fields.lastName}`);
  const digits = fields.phone.replace(/\D/g, "");
  const duplicates = state.patients.filter((patient) => {
    const filed = fileOf(patient);
    const nameMatch = fullName && normalize(patient.name) === fullName;
    const phoneMatch =
      digits.length >= 7 &&
      filed.phone &&
      filed.phone.replace(/\D/g, "") === digits;
    return nameMatch || phoneMatch;
  });
  const create = () => {
    if (!state.signedInId) return;
    dispatch({
      type: "addPatient",
      patient: {
        name: `${fields.firstName.trim()} ${fields.lastName.trim()}`,
        firstName: fields.firstName.trim(),
        lastName: fields.lastName.trim(),
        condition: "Non renseigné",
        age: ageFrom(fields.dob) ?? 0,
        nextVisit: "Non planifié",
        practiceRelationship: fields.practiceRelationship,
        born: fields.dob,
        sex: fields.sex,
        phone: fields.phone.trim() || undefined,
        email: fields.email.trim() || undefined,
        blood: fields.blood || undefined,
        doctorId: fields.doctorId || undefined,
      },
    });
  };
  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const found = validate(fields);
    if (fields.doctorId && !state.members.some(member => member.id === fields.doctorId && member.role === "doctor" && !member.archived))
      found.doctorId = "Ce médecin n’est plus disponible. Choisissez un médecin actif ou laissez le champ non renseigné.";
    setErrors(found);
    const firstBad = Object.keys(found)[0];
    if (firstBad) {
      document.querySelector<HTMLElement>(`[name="${firstBad}"]`)?.focus();
      return;
    }
    if (duplicates.length && !reviewing) {
      setReviewing(true);
      return;
    }
    create();
  };
  return (
    <>
    <Modal
      open={open}
      touchClose
      containedScroll
      allowPopovers
      onClose={close}
      onSubmit={submit}
      labelledBy="add-patient-title"
      title="Ajouter un patient"
      subtitle=""
      footer={
        <>
          <div className="ml-auto flex w-full flex-col gap-[8px] sm:w-auto sm:flex-row sm:items-center">
            <button
              type="button"
              onClick={close}
              className="clinical-touch min-h-[40px] cursor-pointer rounded-full px-[14px] font-text text-[13px] font-semibold text-[#5c626b] hover:bg-[#f1f4f8]"
            >
              Annuler
            </button>
            <button
              type="submit"
              className="disabled:cursor-not-allowed disabled:opacity-50 clinical-touch min-h-[40px] cursor-pointer rounded-full bg-navy px-[16px] font-text text-[13px] font-semibold text-white hover:brightness-125"
            >
              {reviewing ? "Créer quand même" : "Ajouter le patient"}
            </button>
          </div>
        </>
      }
    >
      <div className="grid grid-cols-1 gap-x-[12px] gap-y-[11px] px-[20px] py-[15px] sm:grid-cols-2">
        <Field id="firstName" label="Prénom" required error={errors.firstName}>
          <input
            id="firstName"
            name="firstName"
            required
            data-autofocus
            maxLength={100}
            value={fields.firstName}
            onChange={(e) => set("firstName", e.target.value)}
            aria-invalid={!!errors.firstName}
            aria-describedby={errors.firstName ? "err-firstName" : undefined}
            className={`${FIELD} clinical-touch text-[16px] sm:text-[14px]`}
            placeholder="Prénom"
          />
        </Field>
        <Field id="lastName" label="Nom" required error={errors.lastName}>
          <input
            id="lastName"
            name="lastName"
            required
            maxLength={100}
            value={fields.lastName}
            onChange={(e) => set("lastName", e.target.value)}
            aria-invalid={!!errors.lastName}
            aria-describedby={errors.lastName ? "err-lastName" : undefined}
            className={`${FIELD} clinical-touch text-[16px] sm:text-[14px]`}
            placeholder="Nom"
          />
        </Field>
        <Field id="dob" label="Date de naissance" required error={errors.dob}>
          <DatePicker id="dob" name="dob" label="la date de naissance" required value={fields.dob} max={localToday()} onChange={(value) => set("dob", value)} invalid={Boolean(errors.dob)} describedBy={errors.dob ? "err-dob" : undefined} />
        </Field>
        <Field id="sex" label="Sexe" required error={errors.sex}>
          <SearchSelect searchable={false} id="sex" name="sex" required aria-invalid={!!errors.sex} aria-describedby={errors.sex ? "err-sex" : undefined} value={fields.sex} onChange={event => set("sex", event.target.value)} className="bg-white"><option value="">Sélectionnez une option</option><option value="Femme">Femme</option><option value="Homme">Homme</option></SearchSelect>
        </Field>
        <Field id="phone" label="Téléphone (facultatif)" error={errors.phone}>
          <input
            id="phone"
            name="phone"
            type="tel"
            maxLength={32}
            value={fields.phone}
            onChange={(e) => set("phone", e.target.value)}
            aria-invalid={!!errors.phone}
            aria-describedby={errors.phone ? "err-phone" : undefined}
            className={`${FIELD} clinical-touch text-[16px] sm:text-[14px]`}
            placeholder="+213 660 00 00 00"
          />
        </Field>
        <Field id="email" label="E-mail (facultatif)" error={errors.email}>
          <input
            id="email"
            name="email"
            type="email"
            maxLength={254}
            value={fields.email}
            onChange={(e) => set("email", e.target.value)}
            aria-invalid={!!errors.email}
            aria-describedby={errors.email ? "err-email" : undefined}
            className={`${FIELD} clinical-touch text-[16px] sm:text-[14px]`}
            placeholder="exemple@cabinet.dz"
          />
        </Field>
        <Field id="blood" label="Groupe sanguin (facultatif)">
          <SearchSelect searchable={false} id="blood" name="blood" value={fields.blood || "none"} onChange={event => set("blood", event.target.value === "none" ? "" : event.target.value)} className="bg-white"><option value="none">Non renseigné</option>{["A+","A-","B+","B-","AB+","AB-","O+","O-"].map(value => <option key={value} value={value}>{value}</option>)}</SearchSelect>
        </Field>
        <Field id="doctorId" label="Médecin référent (facultatif)" error={errors.doctorId}>
          <SearchSelect id="doctorId" name="doctorId" aria-invalid={!!errors.doctorId} aria-describedby={errors.doctorId ? "err-doctorId" : undefined} value={fields.doctorId || "none"} onChange={event => set("doctorId", event.target.value === "none" ? "" : event.target.value)} className="bg-white"><option value="none">Non renseigné</option>{state.members.filter(member => member.role === "doctor" && !member.archived).map(member => <option key={member.id} value={member.id} data-search={member.name}>{memberDisplayName(member,state.signedInId)}</option>)}</SearchSelect>
        </Field>
        <div className="sm:col-span-2">
          <span className={LABEL} id="status-label">
            Patient au cabinet
          </span>
          <div role="group" aria-labelledby="status-label" className={`${TRACK} h-auto min-h-[40px]`}>
            {RELATIONSHIPS.map((item) => (
              <button
                type="button"
                key={item.id}
                aria-pressed={fields.practiceRelationship === item.id}
                onClick={() => set("practiceRelationship", item.id)}
                className={`${TRACK_ITEM} clinical-touch min-h-[34px] ${fields.practiceRelationship === item.id ? TRACK_ON : TRACK_OFF}`}
              >
                {item.label}
              </button>
            ))}
          </div>
          <p className="mt-[5px] font-text text-[12px] leading-[1.4] text-[#5c6571]">
            {RELATIONSHIPS.find((item) => item.id === fields.practiceRelationship)?.description}
          </p>
        </div>
        {reviewing && (
          <div
            ref={duplicateNotice}
            role="alert"
            tabIndex={-1}
            className="sm:col-span-2 rounded-[8px] bg-[#fff8e9] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#775b25] px-[10px] py-[9px] font-text text-[13px] leading-[1.5] text-[#775b25]"
          >
            <strong>Des patients similaires ont été trouvés</strong>
            <p>
              Vérifiez ces correspondances avant de créer le dossier. Une similitude ne confirme pas qu’il s’agit de la même personne.
            </p>
            <ul className="mt-[5px] list-inside list-disc">
              {duplicates.map((patient) => (
                <li key={patient.id}>
                  {patient.name} · {patient.mrn} · Né(e) le{" "}
                  {fileOf(patient).born ?? "date non renseignée"}
                </li>
              ))}
            </ul>
            <p className="mt-[5px]">
              Annulez pour vérifier le dossier existant ou créez le nouveau dossier après vérification.
            </p>
          </div>
        )}
      </div>
    </Modal>
    <AlertDialog open={open && confirmDiscard} onOpenChange={setConfirmDiscard}>
      <AlertDialogContent
        onOpenAutoFocus={(event) => { event.preventDefault(); keepEditing.current?.focus(); }}
        onCloseAutoFocus={(event) => { event.preventDefault(); if (open) previousFocus.current?.focus(); }}
      >
        <div className="border-b border-[#eef1f5] px-5 pb-[13px] pt-4">
          <AlertDialogTitle>Abandonner la création du patient ?</AlertDialogTitle>
        </div>
        <div className="px-5 py-4">
          <AlertDialogDescription>Les informations saisies seront perdues. Aucun dossier patient ne sera créé.</AlertDialogDescription>
        </div>
        <div className="flex flex-col items-end gap-2 border-t border-[#eef1f5] px-5 py-[13px] sm:flex-row sm:justify-end">
          <AlertDialogCancel ref={keepEditing} className="clinical-touch min-h-[40px] rounded-full bg-[#f1f4f8] px-4 text-[13px] font-semibold text-[#232c44] hover:bg-[#e6ebf2] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44]">Continuer la saisie</AlertDialogCancel>
          <AlertDialogAction onClick={() => { setConfirmDiscard(false); dispatch({ type: "patientDialog", open: false }); }} className="clinical-touch min-h-[40px] rounded-full bg-[#9b1c1c] px-4 text-[13px] font-semibold text-white hover:bg-[#7f1d1d] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9b1c1c]">Abandonner la création</AlertDialogAction>
        </div>
      </AlertDialogContent>
    </AlertDialog>
    </>
  );
}
