"use client";

/* Settings -> Appointment slots. One number for the whole practice: how long a visit is booked for.
   The agenda spaces its free slots with it, the appointment sheet prints it as the length of the
   booking. It does not measure actual consultation duration. */
import { useDashboard } from "@/lib/dashboard-context";
import { SlotDurationSelector } from "./SlotDurationSelector";

export function AppointmentSlotSetting() {
  const { state, dispatch, can } = useDashboard();
  const minutes = state.slotMinutes;

  return (
    <div className="rounded-[10px] bg-[#f7f9fb] px-[12px] py-[11px]">
      <div className="flex flex-wrap items-center gap-[10px]">
        <span className="flex size-[28px] shrink-0 items-center justify-center rounded-full bg-white font-text text-[10px] font-semibold text-[#232c44] ring-inset ring-1 ring-[#e4e9f0]">
          AS
        </span>
        <span className="min-w-0">
          <span className="block font-text text-[11px] font-semibold leading-none tracking-[-0.02em] text-[#050515]">
            Créneaux de rendez-vous
          </span>
          <span className="mt-[4px] block font-text text-[12px] leading-none tracking-[-0.01em] text-[#5c6571]">
            Durée de chaque rendez-vous
          </span>
        </span>

        <SlotDurationSelector
          minutes={minutes}
          disabled={!can("settings.manage")}
          onChange={(option) => {
            dispatch({ type: "slotMinutes", minutes: option });
            dispatch({
              type: "toast",
              text: `Les rendez-vous durent désormais ${option} minutes`,
            });
          }}
        />
      </div>

      <p
        aria-live="polite"
        className="mt-[8px] font-text text-[12px] leading-[1.45] tracking-[-0.01em] text-[#5c6571]"
      >
        Un rendez-vous dure {minutes} minutes : l’agenda propose les prochains créneaux libres selon cette durée, qui est également indiquée sur la fiche du rendez-vous. Les heures réelles de fin des consultations ne sont pas enregistrées dans cette démonstration.
      </p>
    </div>
  );
}
