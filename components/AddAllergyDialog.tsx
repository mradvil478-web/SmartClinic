"use client";
import { clinicalClock } from "@/lib/clinical-clock";


/* Adding an allergy is a small medical act, not a line of text: what the patient reacts to,
   whether it is an allergy or an intolerance — the pill on the record turns red or amber on
   it — what it does to them when it happens, and the day it was taken down. The record's
   narrow column cannot hold four answers, so the button opens this: the allergen with the
   usual suspects to pick from, the kind, the reaction and the day, signed by whoever is at
   the desk. It is written the moment it is saved; nothing is left half-entered. */

import { useEffect, useId, useState } from "react";

import { useDiscardChanges } from "./DiscardChangesDialog";
import { useDashboard } from "@/lib/dashboard-context";
import { allergen, type Allergen } from "@/lib/mock-data";
import { ALLERGEN_CATALOG, allergenNamesMatch, filterAllergens } from "@/lib/allergen-catalog";
import { Combobox } from "./Combobox";
import { Field, Modal } from "./Modal";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { SearchSelect } from "./SearchSelect";
import { DatePicker } from "./DatePicker";
import { FIELD, LABEL, TRACK, TRACK_ITEM, TRACK_OFF, TRACK_ON } from "./form";

const ALLERGEN_OPTIONS = filterAllergens("").map(item => ({ id: item.id, label: item.label, meta: `${item.category} · ${item.group}`, keywords: [item.id, item.group, ...item.synonyms].join(" ") }));

const KINDS: { id: Allergen["kind"]; label: string; hint: string }[] = [
  { id: "unknown", label: "Inconnu", hint: "Mécanisme non déterminé ; une réaction suspectée reste importante." },
  { id: "allergy", label: "Allergie", hint: "Réaction considérée comme allergique." },
  {
    id: "intolerance",
    label: "Intolérance",
    hint: "Réaction considérée comme non allergique.",
  },
];

type Fields = {
  name: string;
  kind: Allergen["kind"];
  reaction: string;
  since: string;
  severity: NonNullable<Allergen["reactionSeverity"]>;
};

/**
 * The record's Add button, opened: the allergen, its kind, what it does and the day, on the
 * file of the patient whose record is behind the panel.
 */
export function AddAllergyDialog({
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
  /** the allergens already on the file, by name */
  taken: string[];
}) {
  const { state, dispatch } = useDashboard();
  const me = state.members.find((member) => member.id === state.signedInId);
  const id = useId();
  const [fields, setFields] = useState<Fields>({
    name: "",
    kind: "unknown",
    reaction: "",
    since: "",
    severity: "unknown",
  });
  const [selection, setSelection] = useState("");
  const [query, setQuery] = useState("");
  const [errors, setErrors] = useState<Partial<Record<keyof Fields, string>>>(
    {},
  );

  const { requestClose, dialog: discardDialog } = useDiscardChanges(open && Boolean(selection || query || fields.name || fields.reaction || fields.kind !== "unknown" || Boolean(fields.since) || fields.severity !== "unknown"), onClose);

  /* every opening starts clean: the last allergy typed is not the next one */
  useEffect(() => {
    if (!open) return;
    setFields({ name: "", kind: "unknown", reaction: "", since: "", severity: "unknown" });
    setErrors({});
    setSelection("");
    setQuery("");
  }, [open]);

  const set = <K extends keyof Fields>(key: K, value: Fields[K]) => {
    setFields((held) => ({ ...held, [key]: value }));
    setErrors((held) => ({ ...held, [key]: undefined }));
  };

  const selected = ALLERGEN_CATALOG.find(item => item.id === selection);
  const custom = selection.startsWith("create:") ? (() => { try { return decodeURIComponent(selection.slice(7)).trim(); } catch { return ""; } })() : "";
  const selectedName = selected?.label ?? custom;
  const duplicate = selectedName && taken.some(item => allergenNamesMatch(item, selectedName));
  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const name = selectedName;
    if (name.length < 2) {
      setErrors({ name: "Saisissez un allergène (au moins deux caractères)." });
      document.getElementById("allergen-name")?.focus();
      return;
    }
    const held = taken.find(
      (item) => allergenNamesMatch(item, name),
    );
    if (held) {
      setErrors({ name: `${held} figure déjà dans la liste des allergies.` });
      document.getElementById("allergen-name")?.focus();
      return;
    }
    /* an allergy is taken down on a day that has happened */
    if (fields.since && fields.since > clinicalClock().date) {
      setErrors({ since: "La date ne peut pas être dans le futur." });
      return;
    }
    dispatch({
      type: "allergyAdd",
      patientId,
      allergen: { ...allergen(name, fields.kind, fields.reaction.trim(), clinicalClock().date, me?.id ?? ""), ...(fields.since ? { reactionDate: fields.since } : {}), reactionSeverity: fields.severity, ...(selected ? { catalogId: selected.id } : {}) },
    });
    onClose();
  };

  return (
    <><Modal
      open={open}
      touchClose
      allowPopovers
      onClose={requestClose}
      onSubmit={submit}
      labelledBy={`${id}-title`}
      title="Ajouter une allergie"
      subtitle={`Ajoutez une allergie ou une intolérance au dossier de ${patientName}.`}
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
              Enregistrer l’allergie
            </Button>
          </div>
        </>
      }
    >
      <div className="grid grid-cols-1 gap-x-[12px] gap-y-[11px] px-[20px] py-[15px] sm:grid-cols-2">
        <div className="sm:col-span-2">
          <Combobox id="allergen-name" label="Allergène ou substance" required autoFocus allowCreate createMeta="Substance hors catalogue" value={selection} options={ALLERGEN_OPTIONS} onInputEdit={setQuery} onChange={value => { setSelection(value); setQuery(""); setErrors(current => ({...current,name:undefined})); }} placeholder="Rechercher une substance…" invalid={Boolean(errors.name) || Boolean(duplicate)} hint={errors.name || (duplicate ? "Cet allergène figure déjà dans le dossier." : "Catalogue non exhaustif : recherchez aussi les synonymes ; vous pouvez ajouter une substance absente après vérification.")} />
          {taken.length > 0 && (
            <p className="mt-[7px] font-text text-[12px] leading-[1.4] tracking-[-0.01em] text-[#5c6571]">
              Déjà enregistré :{" "}
              <span className="font-semibold text-[#59626e]">
                {taken.join(", ")}
              </span>
              .
            </p>
          )}
        </div>

        <div>
          <span className={LABEL} id={`${id}-kind`}>
            Type de réaction
          </span>
          <div
            role="radiogroup"
            aria-labelledby={`${id}-kind`}
            className={`${TRACK} h-auto min-h-[46px]`}
          >
            {KINDS.map((item) => {
              const active = fields.kind === item.id;
              return (
                <button key={item.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  tabIndex={active ? 0 : -1}
                  onKeyDown={(event) => { if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(event.key)) return; event.preventDefault(); const delta = ["ArrowLeft", "ArrowUp"].includes(event.key) ? -1 : 1; const next = KINDS[(KINDS.indexOf(item) + delta + KINDS.length) % KINDS.length]; set("kind", next.id); event.currentTarget.closest('[role="radiogroup"]')?.querySelectorAll<HTMLButtonElement>('[role="radio"]')[KINDS.indexOf(next)]?.focus(); }}
                  onClick={() => set("kind", item.id)}
                  className={`clinical-touch min-h-[40px] w-full ${TRACK_ITEM} ${active ? TRACK_ON : TRACK_OFF}`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
          <p className="mt-2 text-[12px] leading-[1.4] text-[#59626e]">{KINDS.find(item => item.id === fields.kind)?.hint}</p>
        </div>

        <Field id="allergen-since" label="Date de réaction · facultatif" error={errors.since}>
          <DatePicker
            id="allergen-since"
            label="la date de constatation"
            value={fields.since}
            max={clinicalClock().date}
            onChange={(value) => set("since", value)}
            invalid={Boolean(errors.since)}
            describedBy={errors.since ? "err-allergen-since" : undefined}
          />
        </Field>

        <Field id="allergen-severity" label="Gravité de la réaction"><SearchSelect searchable={false} id="allergen-severity" value={fields.severity} onChange={event => set("severity", event.target.value as Fields["severity"])}><option value="unknown">Non précisée</option><option value="mild">Légère</option><option value="moderate">Modérée</option><option value="severe">Grave</option></SearchSelect></Field>

        <div className="sm:col-span-2">
          <Field
            id="allergen-reaction"
            label="Réaction observée"
            aside={
              <span className="font-text text-[12px] font-medium leading-none text-[#5c6571]">
                facultatif
              </span>
            }
          >
            <Input
              id="allergen-reaction"
              name="reaction"
              autoComplete="off"
              value={fields.reaction}
              onChange={(event) => set("reaction", event.target.value)}
              placeholder="Éruption cutanée et gonflement, nausées, essoufflement…"
              className={`${FIELD} clinical-touch text-[16px] sm:text-[14px]`}
            />
          </Field>
        </div>
      </div>
    </Modal>{discardDialog}</>
  );
}
