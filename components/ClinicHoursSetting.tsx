"use client";
import { SearchSelect } from "./SearchSelect";

/* Settings -> Clinic hours. One line a day: a lamp, and — while the day is lit — its own opening and
   closing hour, so Saturday can be a morning while Monday runs the whole day. The same state the
   agenda draws: a dark day is hatched in the week view, and each column is pale outside its day. */
import { useDashboard } from "@/lib/dashboard-context";
import {
  CLINIC_HOURS,
  DAY_NAMES,
  WEEKDAYS,
  clockOf,
  hoursLabel,
  minutesOf,
  weeklyHours,
} from "@/lib/mock-data";
import type { ClinicDay } from "@/lib/mock-data";

/** the half hours a clinic can open or close at, 06:00 to 20:00 */
const TIMES = Array.from({ length: (20 - 6) * 2 + 1 }, (_, index) =>
  clockOf(6 * 60 + index * 30),
);

const FIELD =
  "clinical-touch min-h-[40px] cursor-pointer rounded-[6px] bg-white px-[5px] font-text text-[12px] font-semibold leading-none tabular-nums text-[#232c44] border border-[#75808f] transition-colors hover:border-[#596579] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44]";

const LABEL =
  "font-text text-[12px] font-semibold uppercase leading-none tracking-[0.06em] text-[#5c6571]";

/** the two lists of times a day may open or close at, filtered so the day keeps an hour */
const timesFor = (day: ClinicDay) => ({
  opens: TIMES.filter((time) => minutesOf(time) <= minutesOf(day.close) - 60),
  closes: TIMES.filter((time) => minutesOf(time) >= minutesOf(day.open) + 60),
});

export function ClinicHoursSetting() {
  const { state, dispatch, can } = useDashboard();
  const mayManage = can("settings.manage");
  const days = state.hours.days;

  /* the week at a glance: each bar the day's own span, drawn the way the agenda draws it */
  const opened = days.filter((day) => day.on).map((day) => minutesOf(day.open));
  const closed = days
    .filter((day) => day.on)
    .map((day) => minutesOf(day.close));
  const frame = {
    from: opened.length ? Math.floor(Math.min(...opened) / 60) * 60 : 8 * 60,
    to: closed.length ? Math.ceil(Math.max(...closed) / 60) * 60 : 17 * 60,
  };
  const down = (time: string) =>
    ((minutesOf(time) - frame.from) / (frame.to - frame.from)) * 100;

  const changed = days.some((day, index) => {
    const base = CLINIC_HOURS.days[index];
    return (
      day.on !== base.on || day.open !== base.open || day.close !== base.close
    );
  });
  const wednesday = weeklyHours(days);

  return (
    <div
      data-setting="clinic-hours"
      className="rounded-[10px] bg-[#f7f9fb] px-[12px] py-[11px]"
    >
      <div className="flex flex-wrap items-center gap-[10px]">
        <span className="flex size-[28px] shrink-0 items-center justify-center rounded-full bg-white font-text text-[10px] font-semibold text-[#232c44] ring-inset ring-1 ring-[#e4e9f0]">
          CH
        </span>
        <span className="min-w-0">
          <span className="block font-text text-[11px] font-semibold leading-none tracking-[-0.02em] text-[#050515]">
            Horaires du cabinet
          </span>
          <span className="mt-[4px] block font-text text-[12px] leading-none tracking-[-0.01em] text-[#5c6571]">
            Chaque jour possède ses propres horaires, affichés dans l’agenda hebdomadaire.
          </span>
        </span>
      </div>

      <div className="mt-[9px] flex flex-wrap items-center gap-[22px]">
        <ul className="flex min-w-0 max-w-[480px] flex-1 flex-col gap-[1px]">
          {WEEKDAYS.map((weekday, index) => {
            const day = days[index];
            const { opens, closes } = timesFor(day);
            const hours = (minutesOf(day.close) - minutesOf(day.open)) / 60;
            return (
              <li
                key={weekday}
                data-day-row={weekday}
                className="flex flex-wrap items-center gap-[7px] rounded-[7px] px-[4px] py-[2px]"
              >
                <button
                  type="button"
                  aria-pressed={day.on}
                  disabled={!mayManage}
                  aria-label={`${DAY_NAMES[index]} — ${day.on ? "ouvert" : "fermé"}`}
                  onClick={() => {
                    dispatch({ type: "workday", index, on: !day.on });
                    dispatch({
                      type: "toast",
                      text: day.on
                        ? `${DAY_NAMES[index]} : jour de fermeture dans l’agenda`
                        : `${DAY_NAMES[index]} ajouté aux jours ouvrés`,
                    });
                  }}
                  className={`flex clinical-touch min-h-[40px] w-[104px] shrink-0 cursor-pointer items-center gap-[5px] rounded-full px-[9px] py-[5px] font-text text-[12px] font-semibold leading-none tracking-[-0.02em] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44] ${
                    day.on
                      ? "bg-lime text-[#315610] hover:bg-[#c6f067]"
                      : "bg-[#eef1f5] text-[#5c6571] hover:bg-[#e6eaf0]"
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className={`size-[5px] shrink-0 rounded-full transition-[background-color,box-shadow] ${
                      day.on
                        ? "bg-[#315610] shadow-[0_0_5px_1px_rgba(49,86,16,0.45)]"
                        : "bg-[#c3cad4] shadow-none"
                    }`}
                  />
                  {DAY_NAMES[index]}
                </button>

                {day.on ? (
                  <>
                    <label className="flex items-center gap-[4px]">
                      <span className={LABEL}>Ouvrir</span>
                      <SearchSelect
                        aria-label={`${DAY_NAMES[index]} — ouvre à`}
                        disabled={!mayManage}
                        value={day.open}
                        onChange={(event) => {
                          dispatch({
                            type: "hours",
                            index,
                            open: event.target.value,
                          });
                          dispatch({
                            type: "toast",
                            text: `${DAY_NAMES[index]} : ouverture à ${event.target.value}`,
                          });
                        }}
                        className={FIELD}
                      >
                        {opens.map((time) => (
                          <option key={time} value={time}>
                            {time}
                          </option>
                        ))}
                      </SearchSelect>
                    </label>
                    <label className="flex items-center gap-[4px]">
                      <span className={LABEL}>Fermer</span>
                      <SearchSelect
                        aria-label={`${DAY_NAMES[index]} — ferme à`}
                        disabled={!mayManage}
                        value={day.close}
                        onChange={(event) => {
                          dispatch({
                            type: "hours",
                            index,
                            close: event.target.value,
                          });
                          dispatch({
                            type: "toast",
                            text: `${DAY_NAMES[index]} : fermeture à ${event.target.value}`,
                          });
                        }}
                        className={FIELD}
                      >
                        {closes.map((time) => (
                          <option key={time} value={time}>
                            {time}
                          </option>
                        ))}
                      </SearchSelect>
                    </label>
                    <span className="ml-auto font-text text-[12px] font-semibold leading-none tabular-nums text-[#5c6571]">
                      {hours} h
                    </span>
                  </>
                ) : (
                  <span className="font-text text-[12px] leading-none tracking-[-0.01em] text-[#5c6571]">
                    Fermé — aucun rendez-vous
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
          {days.map((day, index) => (
            <span
              key={WEEKDAYS[index]}
              className="flex flex-col items-center gap-[3px]"
            >
              <span className="relative block h-[42px] w-[10px] overflow-hidden rounded-[3px] bg-[#e5eaf1]">
                {day.on && (
                  <span
                    className="absolute inset-x-0 bg-lime shadow-[0_0_0_1px_rgba(49,86,16,0.16)]"
                    style={{
                      top: `${down(day.open)}%`,
                      height: `${down(day.close) - down(day.open)}%`,
                    }}
                  />
                )}
              </span>
              <span className="font-text text-[12px] font-semibold uppercase leading-none tracking-[0.04em] text-[#5c6571]">
                {WEEKDAYS[index][0]}
              </span>
            </span>
          ))}
        </div>
      </div>

      <div className="mt-[8px] flex flex-wrap items-baseline gap-[8px] border-t border-[#e9edf2] pt-[8px]">
        <p
          aria-live="polite"
          className="min-w-0 flex-1 font-text text-[12px] leading-[1.45] tracking-[-0.01em] text-[#5c6571]"
        >
          {days.some((day) => day.on) ? (
            <>
              {hoursLabel(days)} — {wednesday} heures par semaine. L’agenda reprend ces horaires.
            </>
          ) : (
            "Le cabinet est fermé tous les jours : aucun créneau ne peut être réservé."
          )}
        </p>
        {changed && (
          <button
            type="button"
            disabled={!mayManage}
            onClick={() => {
              dispatch({ type: "clinicReset" });
              dispatch({
                type: "toast",
                text: "Les horaires du cabinet ont été réinitialisés : du lundi au vendredi, de 8 h à 17 h ; le samedi, de 9 h à 12 h.",
              });
            }}
            className="clinical-touch min-h-[40px] shrink-0 cursor-pointer font-text text-[12px] font-semibold leading-none text-[#5c6571] underline decoration-[#cdd5e0] underline-offset-[3px] transition-colors hover:text-[#232c44] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44]"
          >
            Rétablir les horaires par défaut
          </button>
        )}
      </div>
    </div>
  );
}
