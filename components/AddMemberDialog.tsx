"use client";
import { FormReadiness } from "./FormReadiness";

/* The "add member" flow: a modal form that hires someone into the mock clinic team. */
import { useEffect, useRef, useState } from "react";
import { UserPlus } from "lucide-react";
import { motion } from "framer-motion";
import { useSafeReducedMotion } from "@/lib/use-safe-reduced-motion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

import { useDashboard } from "@/lib/dashboard-context";
import { SearchSelect } from "./SearchSelect";
import { demoPasswordDigest } from "@/lib/demo-password";
import type { MemberRole } from "@/lib/mock-data";
import { Field, Modal } from "./Modal";
import { Combobox } from "./Combobox";
import { SPECIALTIES } from "@/lib/specialties";
import { FIELD, LABEL, TRACK, TRACK_ITEM, TRACK_OFF, TRACK_ON } from "./form";

type Fields = {
  firstName: string;
  lastName: string;
  role: MemberRole;
  unit: string;
  ordre: string;
  replacementForDoctorId: string;
  email: string;
  phone: string;
};

type Errors = Partial<Record<keyof Fields, string>>;

const EMPTY: Fields = {
  firstName: "",
  lastName: "",
  role: "doctor",
  unit: "",
  ordre: "",
  replacementForDoctorId: "",
  email: "",
  phone: "",
};

const ROLES: { id: MemberRole; label: string }[] = [
  { id: "doctor", label: "Médecin" },
  { id: "nurse", label: "Infirmier" }
];

/** Le champ complémentaire dépend du profil choisi. */
const UNIT: Record<
  MemberRole,
  { label: string; placeholder: string; error: string }
> = {
  doctor: {
    label: "Spécialité",
    placeholder: "Cardiologie",
    error: "Saisissez la spécialité.",
  },
  nurse: {
    label: "Service",
    placeholder: "Soins infirmiers",
    error: "Saisissez le service.",
  },
};

function validate(fields: Fields, takenEmails: string[]): Errors {
  const errors: Errors = {};
  if (fields.firstName.trim().length < 2)
    errors.firstName = "Saisissez un prénom valide.";
  if (fields.lastName.trim().length < 2)
    errors.lastName = "Saisissez un nom valide.";
  if (fields.unit.trim().length < 2)
    errors.unit = UNIT[fields.role].error;
  if (fields.role === "doctor" && !fields.ordre.trim()) errors.ordre = "Saisissez le numéro d’ordre du médecin.";
  if (!fields.email) errors.email = "Saisissez une adresse e-mail professionnelle.";
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(fields.email))
    errors.email = "Saisissez une adresse e-mail valide.";
  else if (
    takenEmails.some(
      (email) => email.toLowerCase() === fields.email.trim().toLowerCase(),
    )
  )
    errors.email = "Cette adresse e-mail est déjà utilisée par un membre.";

  const digits = fields.phone.replace(/\D/g, "");
  if (digits.length < 7 || digits.length > 15)
    errors.phone = "Saisissez un numéro de téléphone valide.";
  return errors;
}

/**
 * Formulaire d’ajout d’un membre de l’équipe. Le profil détermine le champ complémentaire :
 * spécialité pour un médecin, service pour un infirmier.
 */
export function AddMemberDialog() {
  const { state, dispatch } = useDashboard();
  const open = state.memberDialogOpen;
  const reduceMotion = useSafeReducedMotion();
  const [fields, setFields] = useState<Fields>(EMPTY);
  const [errors, setErrors] = useState<Errors>({});
  const [submitted, setSubmitted] = useState(false);
  const requestToken = useRef(0);
  const [password, setPassword] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [busy, setBusy] = useState(false);

  const close = () => { requestToken.current++; setBusy(false); setPassword(""); setPasswordError(""); dispatch({ type: "memberDialog", open: false }); };

  useEffect(() => {
    if (!open) return;
    setFields(EMPTY);
    setErrors({});
    setSubmitted(false);
    setPassword("");
    setPasswordError("");
  }, [open]);

  const set = <K extends keyof Fields>(key: K, value: Fields[K]) => {
    setFields((prev) => ({ ...prev, [key]: value }));
    if (submitted) setErrors((prev) => ({ ...prev, [key]: undefined }));
  };

  const selectRole = (role: MemberRole) => {
    if (role !== fields.role) {
      setFields((prev) => ({ ...prev, role, unit: "" }));
      setErrors((prev) => ({ ...prev, unit: undefined }));
    }
  };

  const readiness = validate(fields, state.members.map(member => member.email));
  const ready = Object.keys(readiness).length === 0 && password.length >= 8 && password.length <= 128 && !busy;
  const onSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setSubmitted(true);
    const found = validate(
      fields,
      state.members.map((member) => member.email),
    );
    setErrors(found);
    const firstBad = Object.keys(found)[0];
    if (firstBad) {
      document.querySelector<HTMLElement>(firstBad === "unit" ? '[name="unit"], #memberRole' : `[name="${firstBad}"]`)?.focus();
      return;
    }
    if (password.length < 8 || password.length > 128) { setPasswordError("Saisissez 8 à 128 caractères fictifs."); document.getElementById("memberDemoPassword")?.focus(); return; }
    setBusy(true);
    const token = ++requestToken.current;
    let demoPassword;
    try { demoPassword = await demoPasswordDigest(password); }
    catch { setPasswordError("Simulation indisponible dans ce navigateur."); setBusy(false); return; }
    if (token !== requestToken.current) return;
    setPassword(""); setBusy(false);
    dispatch({
      type: "addMember",
      demoPassword,
      member: {
        name: `${fields.firstName.trim()} ${fields.lastName.trim()}`,
        role: fields.role,
        unit: fields.unit.trim(),
        ordre: fields.role === "doctor" ? fields.ordre.trim() : undefined,
        replacementForDoctorId: fields.role === "doctor" ? fields.replacementForDoctorId || undefined : undefined,
        email: fields.email.trim(),
        phone: fields.phone.trim(),
        status: "on-shift",
        since: String(new Date().getFullYear()),
      },
    });
  };

  return (
    <Modal
      open={open}
      touchClose
      containedScroll
      onClose={close}
      onSubmit={onSubmit}
      labelledBy="add-member-title"
      title="Ajouter un membre à l’équipe"
      subtitle="Le numéro d’ordre est obligatoire pour les médecins."
      footer={
        <>
          <div className="ml-auto flex w-full flex-col gap-[8px] sm:w-auto sm:flex-row sm:items-center">
            <Button
              variant="ghost" size={null}
              type="button"
              onClick={close}
              className="clinical-touch min-h-[40px] cursor-pointer rounded-full px-[14px] font-text text-[13px] font-semibold leading-none text-[#5c626b] transition-colors hover:bg-[#f1f4f8] hover:text-[#232c44] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44]"
            >
              Annuler
            </Button>
            <Button
              size={null}
              type="submit"
              disabled={!ready}
              className="clinical-touch min-h-[40px] cursor-pointer rounded-full bg-navy px-[16px] font-text text-[13px] font-semibold leading-none text-[#f5fdff] transition-[filter,transform] hover:brightness-125 active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0b1020]"
            >
              <UserPlus aria-hidden="true" className="size-[12px]" /> Ajouter membre
            </Button>
          </div>
        </>
      }
    >
      <div className="grid grid-cols-1 gap-x-[12px] gap-y-[11px] px-[20px] py-[15px] sm:grid-cols-2">
        <div className="sm:col-span-2"><FormReadiness messages={[...Object.values(readiness), password.length < 8 && "Saisissez un mot de passe fictif de 8 caractères minimum."]} /></div>
        <Field id="memberFirstName" label="Prénom" required error={errors.firstName}>
          <Input
            id="memberFirstName"
            required
            name="firstName"
            data-autofocus
            autoComplete="off"
            value={fields.firstName}
            onChange={(event) => set("firstName", event.target.value)}
            aria-invalid={Boolean(errors.firstName)}
            aria-describedby={
              errors.firstName ? "err-memberFirstName" : undefined
            }
            className={`${FIELD} clinical-touch text-[16px] sm:text-[14px]`}
            placeholder="Karim"
          />
        </Field>

        <Field id="memberLastName" label="Nom" required error={errors.lastName}>
          <Input
            id="memberLastName"
            required
            name="lastName"
            autoComplete="off"
            value={fields.lastName}
            onChange={(event) => set("lastName", event.target.value)}
            aria-invalid={Boolean(errors.lastName)}
            aria-describedby={
              errors.lastName ? "err-memberLastName" : undefined
            }
            className={`${FIELD} clinical-touch text-[16px] sm:text-[14px]`}
            placeholder="Belkacem"
          />
        </Field>

        <div className="sm:col-span-2">
          <span className={LABEL} id="member-role-label">
            Profil
          </span>
          <div
            role="radiogroup"
            aria-labelledby="member-role-label"
            className={`${TRACK} h-auto min-h-[40px]`}
          >
            {ROLES.map((role) => {
              const active = fields.role === role.id;
              return (
                <Button
                  variant="ghost" size={null}
                  key={role.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  tabIndex={active ? 0 : -1}
                  name="role"
                  onClick={() => selectRole(role.id)}
                  onKeyDown={(event) => {
                    if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(event.key)) return;
                    event.preventDefault();
                    const next = ROLES[(ROLES.findIndex((item) => item.id === role.id) + (event.key === "ArrowLeft" || event.key === "ArrowUp" ? -1 : 1) + ROLES.length) % ROLES.length];
                    selectRole(next.id);
                    event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>('[role="radio"]')[ROLES.indexOf(next)]?.focus();
                  }}
                  className={`${TRACK_ITEM} clinical-touch min-h-[34px] ${active ? `${TRACK_ON} hover:bg-navy hover:text-[#e6eff9]` : `${TRACK_OFF} !text-[#485261]`}`}
                >
                  {role.label}
                </Button>
              );
            })}
          </div>
        </div>

        <motion.div key={fields.role} initial={reduceMotion ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: reduceMotion ? 0 : 0.12 }}>
        {fields.role === "doctor" ? (
          <Combobox
            id="memberRole"
            label="Spécialité"
            required
            placeholder="Rechercher une spécialité…"
            options={SPECIALTIES}
            fieldClassName={`${FIELD} clinical-touch text-[16px] sm:text-[14px]`}
            value={fields.unit ? (SPECIALTIES.some((option) => option.id === fields.unit) ? fields.unit : `create:${encodeURIComponent(fields.unit)}`) : ""}
            onChange={(value) => set("unit", value.startsWith("create:") ? decodeURIComponent(value.slice(7)) : value)}
            onInputEdit={() => set("unit", "")}
            allowCreate
            createMeta="Spécialité personnalisée"
            invalid={Boolean(errors.unit)}
            hint={errors.unit ? <span className="text-[#c44646]">{errors.unit}</span> : "Sélectionnez une spécialité ou ajoutez-en une."}
          />
        ) : (
          <Field id="memberRole" label={UNIT.nurse.label} required error={errors.unit}>
            <Input
              id="memberRole"
              required
              name="unit"
              autoComplete="off"
              value={fields.unit}
              onChange={(event) => set("unit", event.target.value)}
              aria-invalid={Boolean(errors.unit)}
              aria-describedby={errors.unit ? "err-memberRole" : undefined}
              className={`${FIELD} clinical-touch text-[16px] sm:text-[14px]`}
              placeholder={UNIT.nurse.placeholder}
            />
          </Field>
        )}

        </motion.div>

        {fields.role === "doctor" && (
          <Field id="memberOrdre" label="N° d’ordre" required error={errors.ordre}>
            <Input id="memberOrdre" name="ordre" required aria-invalid={Boolean(errors.ordre)} aria-describedby={errors.ordre ? "err-memberOrdre" : undefined} autoComplete="off" maxLength={60} value={fields.ordre} onChange={(event) => set("ordre", event.target.value)} className={`${FIELD} clinical-touch text-[16px] sm:text-[14px]`} placeholder="Ex. 16/13638" />
          </Field>
        )}

        {fields.role === "doctor" && <Field id="member-replacement-for" label="Médecin remplacé (facultatif)">
          <SearchSelect id="member-replacement-for" value={fields.replacementForDoctorId} onChange={event => set("replacementForDoctorId", event.currentTarget.value)} className={`${FIELD} clinical-touch text-[16px] sm:text-[14px]`} aria-label="Médecin remplacé">
            <option value="">Aucun — médecin indépendant</option>
            {state.members.filter(member => member.role === "doctor" && !member.archived).map(member => <option key={member.id} value={member.id}>{member.name} · {member.unit}{member.principal ? " · médecin responsable" : ""}</option>)}
          </SearchSelect>
          <p className="mt-[4px] text-[12px] leading-[1.4] text-[#5c6571]">Le médecin conserve ses droits cliniques ordinaires. Ce rattachement ne lui donne aucun droit d’administration.</p>
        </Field>}

        <div className="min-w-0">
          <Field id="memberEmail" label="E-mail professionnel" required error={errors.email}>
            <Input
              id="memberEmail"
              required
              name="email"
              type="email"
              autoComplete="off"
              value={fields.email}
              onChange={(event) => set("email", event.target.value)}
              aria-invalid={Boolean(errors.email)}
              aria-describedby={errors.email ? "err-memberEmail" : undefined}
              className={`${FIELD} clinical-touch text-[16px] sm:text-[14px]`}
              placeholder="exemple@cabinet.dz"
            />
          </Field>
        </div>

        <div className="min-w-0">
          <Field id="memberPhone" label="Téléphone" required error={errors.phone}>
            <Input
              id="memberPhone"
              required
              name="phone"
              type="tel"
              autoComplete="off"
              value={fields.phone}
              onChange={(event) => set("phone", event.target.value)}
              aria-invalid={Boolean(errors.phone)}
              aria-describedby={errors.phone ? "err-memberPhone" : undefined}
              className={`${FIELD} clinical-touch text-[16px] sm:text-[14px]`}
              placeholder="+213 661 00 00 00"
            />
          </Field>
        </div>

        <div className="sm:col-span-2">
          <Field id="memberDemoPassword" label="Mot de passe fictif initial" required error={passwordError}>
            <Input id="memberDemoPassword" type="password" autoComplete="new-password" required minLength={8} maxLength={128} value={password} onChange={event => { setPassword(event.target.value); setPasswordError(""); }} aria-invalid={!!passwordError} aria-describedby="member-password-note" className={`${FIELD} clinical-touch text-[16px] sm:text-[14px]`} />
          </Field>
          <p id="member-password-note" className="mt-1 text-[12px] leading-[1.45] text-[#59626e]">Simulation uniquement : utilisez une valeur fictive de 8 caractères minimum, jamais un vrai mot de passe. Elle ne permet pas de se connecter, n’est pas envoyée au membre et disparaît au rechargement.</p>
        </div>
        <p className="sm:col-span-2 font-text text-[12px] leading-[1.4] tracking-[-0.01em] text-[#5c6571]">
          Le nouveau membre sera ajouté avec le statut « En service ».
        </p>
      </div>
    </Modal>
  );
}
