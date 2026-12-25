"use client";
import { memberDisplayName, memberFullName } from "@/lib/member-display";

/* Settings -> Consulting rooms. One room per doctor, typed in here and read everywhere a room is
   named: the waiting board calls a patient to it, the appointment sheet prints it, and the agenda
   says where the doctor sits. A field left empty is a doctor without a room — their patients are
   called to the desk. */
import { DoorOpen, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useDashboard, roomKey } from "@/lib/dashboard-context";
import { DOCTOR_ROOMS } from "@/lib/mock-data";
import { ROOM_NAME_LIMIT } from "@/lib/cabinet-settings";
import { MemberAvatar } from "./MemberAvatar";

const FIELD =
  "clinical-touch h-[40px] w-full max-w-full sm:w-[180px] sm:max-w-[48%] rounded-[6px] bg-white px-[7px] font-text text-[16px] sm:text-[14px] font-semibold leading-none tracking-[-0.01em] text-[#232c44] border border-[#75808f] transition-colors placeholder:font-normal placeholder:text-[#5c6571] hover:border-[#596579] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44]";

export function RoomsSetting() {
  const { state, dispatch, can } = useDashboard();
  const mayManage = can("settings.manage");
  const doctors = state.members.filter((member) => member.role === "doctor" && !member.archived);

  /* two doctors in one room is a mistake the board would act on, so it is said out loud */
  const taken = new Map<string, { room: string; names: string[] }>();
  doctors.forEach((doctor) => {
    const room = state.rooms[doctor.id]?.trim();
    if (!room) return;
    const key = roomKey(room);
    const held = taken.get(key);
    taken.set(key, {
      room: held?.room ?? room,
      names: [...(held?.names ?? []), memberDisplayName(doctor, state.signedInId)],
    });
  });
  const shared = [...taken.values()].filter((held) => held.names.length > 1);
  const changed = doctors.some(
    (doctor) =>
      (state.rooms[doctor.id] ?? "") !== (DOCTOR_ROOMS[doctor.id] ?? ""),
  );

  return (
    <div className="rounded-[10px] bg-[#f7f9fb] px-[12px] py-[11px]">
      <div className="flex flex-wrap items-center gap-[10px]">
        <span className="flex size-[28px] shrink-0 items-center justify-center rounded-full bg-white font-text text-[13px] font-semibold text-[#232c44] ring-inset ring-1 ring-[#e4e9f0]">
          <DoorOpen aria-hidden="true" className="size-[14px]" />
        </span>
        <span className="min-w-[150px] flex-1">
          <span className="block font-text text-[14px] font-semibold leading-[1.3] tracking-[-0.02em] text-[#050515]">
            Salles de consultation
          </span>
          <span className="mt-[4px] block font-text text-[13px] leading-[1.4] tracking-[-0.01em] text-[#5c6571]">
            Une salle de consultation par médecin — les appels sont orientés vers sa salle de consultation
          </span>
        </span>
        <Button
          variant="ghost" size={null}
          type="button"
          disabled={!mayManage || !changed}
          onClick={() => {
            dispatch({ type: "roomsReset" });
          }}
          className="clinical-touch ml-auto min-h-[40px] cursor-pointer rounded-full px-[12px] py-[6px] font-text text-[12px] font-semibold leading-none text-[#59626e] transition-colors hover:bg-white hover:text-[#232c44] disabled:cursor-default disabled:text-[#737c89] disabled:opacity-100 disabled:hover:bg-transparent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44]"
        >
          <RotateCcw aria-hidden="true" className="mr-1 inline size-[12px]" /> Rétablir les salles de consultation
        </Button>
      </div>

      <ul className="mt-[9px] grid grid-cols-1 gap-[4px] xl:grid-cols-2">
        {doctors.map((doctor) => (
          <li
            key={doctor.id}
            className="flex flex-wrap items-center gap-[10px] rounded-[8px] bg-white px-[10px] py-[9px] ring-inset ring-1 ring-[#e4e9f0]"
          >
            <MemberAvatar member={doctor} size={32} className="bg-[#f7f9fb]" />
            <span className="min-w-[120px] flex-1">
              <span className="block break-words font-text text-[14px] font-semibold leading-[1.3] tracking-[-0.02em] text-[#050515]">
                {memberDisplayName(doctor, state.signedInId)}
              </span>
              <span className="mt-[3px] block break-words font-text text-[12px] leading-[1.3] tracking-[-0.01em] text-[#5c6571]">
                {doctor.unit}
              </span>
            </span>
            <Input
              aria-label={`Salle de consultation de ${memberFullName(doctor, state.signedInId)}`}
              disabled={!mayManage}
              maxLength={ROOM_NAME_LIMIT}
              aria-describedby="settings-rooms-hint"
              value={state.rooms[doctor.id] ?? ""}
              placeholder="Aucune salle de consultation"
              onChange={(event) =>
                dispatch({
                  type: "room",
                  doctorId: doctor.id,
                  room: event.target.value,
                })
              }
              className={FIELD}
            />
          </li>
        ))}
      </ul>

      <p
        id="settings-rooms-hint"
        aria-live="polite"
        className={`mt-[8px] font-text text-[12px] leading-[1.45] tracking-[-0.01em] ${
          shared.length ? "text-[#795619]" : "text-[#5c6571]"
        }`}
      >
        {shared.length
          ? `${shared
              .map((held) => `${held.names.join(" et ")} partagent la salle de consultation ${held.room}`)
              .join(" · ")} — un seul patient peut y être appelé à la fois dans cette session.`
          : `Une salle de consultation laissée vide signifie qu’aucune salle de consultation n’est attribuée au médecin : ses patients sont appelés à l’accueil. Le tableau, la fiche de rendez-vous et l’agenda utilisent ces attributions.`}
      </p>
    </div>
  );
}
