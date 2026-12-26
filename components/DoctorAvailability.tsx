"use client";
import { SearchSelect } from "./SearchSelect";

import { useState } from "react";
import { CalendarDays, Clock3, Save, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useDashboard } from "@/lib/dashboard-context";
import {
  availabilityError,
  type DoctorAvailability,
} from "@/lib/doctor-availability";
import {
  DAY_NAMES,
  WEEKDAYS,
  clockOf,
  hoursLabel,
  minutesOf,
  weeklyHours,
} from "@/lib/mock-data";
import { SlotDurationSelector } from "./SlotDurationSelector";

const copy = (value: DoctorAvailability): DoctorAvailability => ({
  slotMinutes: value.slotMinutes,
  days: value.days.map((day) => ({ ...day })),
});
const FIELD =
  "h-[24px] cursor-pointer rounded-[6px] bg-white px-[5px] font-text text-meta font-semibold leading-none tabular-nums text-navy border border-input transition-colors hover:border-[#596579] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";
const LABEL =
  "font-text text-meta font-semibold uppercase leading-none tracking-[0.06em] text-muted-foreground";
const TIMES = Array.from({ length: 96 }, (_, index) => clockOf(index * 15));

export function DoctorAvailability({ doctorId }: { doctorId: string }) {
  const { state, dispatch } = useDashboard();
  const fallback = { days: state.hours.days, slotMinutes: state.slotMinutes };
  const saved = state.doctorAvailability[doctorId];
  const [draft, setDraft] = useState<DoctorAvailability>(() =>
    copy(saved ?? fallback),
  );
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const editable =
    state.signedInId === doctorId &&
    state.members.some((m) => m.id === doctorId && m.role === "doctor");
  const dirty = JSON.stringify(draft) !== JSON.stringify(saved ?? fallback);
  const conflictDays = draft.days.flatMap((day, index) => {
    const clinic = state.hours.days[index];
    return day.on &&
      (!clinic?.on ||
        minutesOf(day.open) < minutesOf(clinic.open) ||
        minutesOf(day.close) > minutesOf(clinic.close))
      ? [DAY_NAMES[index]]
      : [];
  });
  const validWeek = !availabilityError(draft);
  const opened = draft.days
    .filter((day) => day.on)
    .map((day) => minutesOf(day.open));
  const closed = draft.days
    .filter((day) => day.on)
    .map((day) => minutesOf(day.close));
  const from =
    opened.length && validWeek
      ? Math.floor(Math.min(...opened) / 60) * 60
      : 480;
  const to =
    closed.length && validWeek
      ? Math.ceil(Math.max(...closed) / 60) * 60
      : 1020;
  const down = (time: string) =>
    ((minutesOf(time) - from) / Math.max(to - from, 1)) * 100;
  function save(event: React.FormEvent) {
    event.preventDefault();
    const problem = availabilityError(draft);
    if (problem) {
      setError(problem);
      setMessage("");
      return;
    }
    dispatch({ type: "doctorAvailabilitySave", doctorId, availability: draft });
    setError("");
    setMessage("Horaires personnalisés enregistrés pour cette session.");
  }
  return (
    <section
      aria-label="Jours travaillés et durée des rendez-vous"
      className="rounded-card bg-[#f7f9fb] px-[13px] py-[12px]"
    >
      <div className="flex flex-wrap items-start justify-between gap-[8px]">
        <div>
          <h3 className="font-text text-meta font-semibold text-[#050515]">
            Horaires hebdomadaires
          </h3>
          <p className="mt-[5px] font-text text-label leading-[1.5] text-ink-soft">
            Définissez vos jours et horaires habituels ainsi que la durée des rendez-vous. Une seule plage horaire continue est autorisée par jour.
          </p>
        </div>
        <span className="rounded-full bg-white px-[9px] py-[5px] font-text text-meta font-semibold text-[#5c626b] ring-1 ring-inset ring-[#e4e9f0]">
          {saved ? "Horaires personnalisés" : "Valeurs par défaut du cabinet · non enregistrées"}
        </span>
      </div>
      <div
        role="note"
        className="mt-[10px] rounded-field bg-[#fff8e9] px-[10px] py-[8px] font-text text-label leading-[1.5] text-[#775b25]"
      >
        Ces paramètres ne sont conservés que pendant la session. L’Agenda calcule vos créneaux à partir de ces horaires et de cette durée, dans les limites des horaires du cabinet. Les rendez-vous existants et leur durée restent inchangés. Les données ne sont pas synchronisées et ne confirment pas une disponibilité réelle.
      </div>
      {!editable && (
        <p className="mt-[8px] font-text text-label text-ink-soft">
          Seul le médecin connecté peut modifier ces paramètres.
        </p>
      )}
      <form onSubmit={save} className="mt-[12px]">
        <fieldset disabled={!editable}>
          <legend className="sr-only">Jours et horaires de travail</legend>
          <div className="rounded-card bg-[#eef1f5] px-[12px] py-[11px]">
            <div className="flex flex-wrap items-center gap-[10px]">
              <span className="flex size-[28px] shrink-0 items-center justify-center rounded-full bg-white font-text text-label font-semibold text-navy ring-inset ring-1 ring-[#e4e9f0]">
                <CalendarDays aria-hidden="true" className="size-[14px]" />
              </span>
              <span>
                <span className="block font-text text-[11px] font-semibold leading-none text-[#050515]">
                  Horaires de travail
                </span>
                <span className="mt-[4px] block font-text text-meta leading-none text-muted-foreground">
                  Chaque jour possède ses propres horaires
                </span>
              </span>
            </div>
            <div className="mt-[9px] flex flex-wrap items-center gap-[22px]">
              <ul className="flex min-w-0 max-w-[480px] flex-1 flex-col gap-[1px]">
                {draft.days.map((day, index) => {
                  const times = [
                    ...new Set([...TIMES, day.open, day.close]),
                  ].sort();
                  const hours =
                    (minutesOf(day.close) - minutesOf(day.open)) / 60;
                  const update = (patch: Partial<typeof day>) => {
                    setDraft((old) => ({
                      ...old,
                      days: old.days.map((item, i) =>
                        i === index ? { ...item, ...patch } : item,
                      ),
                    }));
                    setMessage("");
                  };
                  return (
                    <li
                      key={DAY_NAMES[index]}
                      className="flex flex-wrap items-center gap-[7px] rounded-tile px-[4px] py-[2px]"
                    >
                      <button
                        type="button"
                        aria-pressed={day.on}
                        aria-label={`${DAY_NAMES[index]} — ${day.on ? "travaillé" : "non travaillé"}`}
                        onClick={() => update({ on: !day.on })}
                        className={`flex min-h-[40px] w-[104px] shrink-0 cursor-pointer items-center gap-[5px] rounded-full px-[9px] py-[5px] font-text text-meta font-semibold leading-none tracking-[-0.02em] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${day.on ? "bg-success-soft text-success-ink hover:bg-[#d6ece1]" : "bg-[#eef1f5] text-muted-foreground hover:bg-[#e6eaf0]"}`}
                      >
                        <span
                          aria-hidden="true"
                          className={`size-[5px] shrink-0 rounded-full ${day.on ? "bg-success-ink shadow-[0_0_5px_1px_rgba(49,86,16,0.45)]" : "bg-[#c3cad4]"}`}
                        />
                        {DAY_NAMES[index]}
                      </button>
                      {day.on ? (
                        <>
                          <label className="flex items-center gap-[4px]">
                            <span className={LABEL}>Ouvrir</span>
                            <SearchSelect
                              aria-label={`${DAY_NAMES[index]} — heure d’ouverture`}
                              value={day.open}
                              onChange={(event) =>
                                update({ open: event.target.value })
                              }
                              className={FIELD}
                            >
                              {times.map((time) => (
                                <option key={time} value={time}>
                                  {time}
                                </option>
                              ))}
                            </SearchSelect>
                          </label>
                          <label className="flex items-center gap-[4px]">
                            <span className={LABEL}>Fermer</span>
                            <SearchSelect
                              aria-label={`${DAY_NAMES[index]} — heure de fermeture`}
                              value={day.close}
                              onChange={(event) =>
                                update({ close: event.target.value })
                              }
                              className={FIELD}
                            >
                              {times.map((time) => (
                                <option key={time} value={time}>
                                  {time}
                                </option>
                              ))}
                            </SearchSelect>
                          </label>
                          <span className="ml-auto font-text text-meta font-semibold tabular-nums text-muted-foreground">
                            {hours > 0 ? `${hours} h` : "Horaires non valides"}
                          </span>
                        </>
                      ) : (
                        <span className="font-text text-meta leading-none text-muted-foreground">
                          Non travaillé
                        </span>
                      )}
                    </li>
                  );
                })}
              </ul>
              <div
                aria-hidden="true"
                className="hidden shrink-0 items-end gap-[4px] sm:flex"
              >
                {draft.days.map((day, index) => (
                  <span
                    key={DAY_NAMES[index]}
                    className="flex flex-col items-center gap-[3px]"
                  >
                    <span className="relative block h-[42px] w-[10px] overflow-hidden rounded-[3px] bg-[#e5eaf1]">
                      {day.on && validWeek && (
                        <span
                          className="absolute inset-x-0 bg-primary-soft shadow-[0_0_0_1px_rgba(5,123,134,0.16)]"
                          style={{
                            top: `${down(day.open)}%`,
                            height: `${down(day.close) - down(day.open)}%`,
                          }}
                        />
                      )}
                    </span>
                    <span className="font-text text-[7px] font-semibold uppercase leading-none text-muted-foreground">
                      {WEEKDAYS[index][0]}
                    </span>
                  </span>
                ))}
              </div>
            </div>
            <p
              aria-live="polite"
              className="mt-[8px] border-t border-[#dfe5eb] pt-[8px] font-text text-meta leading-[1.45] text-muted-foreground"
            >
              {!validWeek
                ? "Vérifiez les horaires de travail avant d’enregistrer."
                : draft.days.some((day) => day.on)
                  ? `${hoursLabel(draft.days)} — ${weeklyHours(draft.days)} heures par semaine.`
                  : "Aucun jour de travail sélectionné."}
            </p>
          </div>
          <div className="mt-[12px] rounded-card bg-[#eef1f5] px-[12px] py-[11px]">
            <div className="flex flex-wrap items-center gap-[10px]">
              <span className="flex size-[28px] shrink-0 items-center justify-center rounded-full bg-white font-text text-label font-semibold text-navy ring-inset ring-1 ring-[#e4e9f0]">
                <Clock3 aria-hidden="true" className="size-[14px]" />
              </span>
              <span className="min-w-0">
                <span className="block font-text text-[11px] font-semibold leading-none text-[#050515]">
                  Créneaux de rendez-vous
                </span>
                <span className="mt-[4px] block font-text text-meta leading-none text-muted-foreground">
                  Durée de vos rendez-vous
                </span>
              </span>
              <SlotDurationSelector
                minutes={draft.slotMinutes}
                onChange={(minutes) => {
                  setDraft((old) => ({ ...old, slotMinutes: minutes }));
                  setMessage("");
                }}
              />
            </div>
          </div>
          {conflictDays.length > 0 && (
            <p className="mt-[9px] font-text text-label leading-[1.5] text-[#8c6125]">
              En dehors des horaires d’ouverture actuels du cabinet : {conflictDays.join(", ")}. Seule la partie comprise dans les horaires du cabinet sera proposée dans l’Agenda.
            </p>
          )}
          {error && (
            <p
              role="alert"
              className="mt-[9px] font-text text-label text-[#a83232]"
            >
              {error}
            </p>
          )}
          {message && (
            <p
              role="status"
              className="mt-[9px] font-text text-label text-success-ink"
            >
              {message}
            </p>
          )}
          {editable && (
            <div className="mt-[12px] flex flex-wrap items-center gap-[8px]">
              <Button
                variant="ghost" size={null}
                type="submit"
                className="cursor-pointer rounded-full bg-primary px-[12px] py-[7px] font-text text-label font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                <Save aria-hidden="true" className="mr-1 inline size-[12px]" /> Enregistrer les horaires
              </Button>
              {dirty && (
                <>
                  <Button
                    variant="ghost" size={null}
                    type="button"
                    onClick={() => {
                      setDraft(copy(saved ?? fallback));
                      setError("");
                      setMessage("");
                    }}
                    className="cursor-pointer rounded-full bg-white px-[12px] py-[7px] font-text text-label font-semibold text-navy ring-1 ring-inset ring-[#e4e9f0]"
                  >
                    <RotateCcw aria-hidden="true" className="mr-1 inline size-[12px]" /> Annuler les modifications
                  </Button>
                  <span className="font-text text-meta text-ink-soft">
                    Les modifications non enregistrées seront perdues si vous quittez cet onglet.
                  </span>
                </>
              )}
            </div>
          )}
        </fieldset>
      </form>
    </section>
  );
}
