"use client";

import { useRef } from "react";
import { X } from "lucide-react";
import { useDashboard } from "@/lib/dashboard-context";
import { Modal } from "./Modal";
import { EmptyState } from "./EmptyState";
import { DoctorCalledPatient, useDoctorCalledPatient } from "./DoctorCalledPatient";

/** Notifications de démonstration ; ouvrir le tiroir conserve le comportement de lecture existant. */
export function NotificationsDrawer({ onClose }: { onClose: () => void }) {
  const { state, dispatch } = useDashboard();
  const calledPatient = useDoctorCalledPatient();
  const closeButton = useRef<HTMLButtonElement>(null);
  const count = state.notifications.length;

  return <Modal open id="header-notifications" sideDrawer containedScroll touchClose onClose={onClose} labelledBy="notifications-title" title="Notifications" subtitle="Exemples de cette session : aucune notification réelle n’est envoyée." footer={<>
    <span aria-live="polite" className="font-text text-[12px] leading-none text-[#5c6571]">{count === 0 ? (calledPatient ? "Aucune autre notification" : "Aucune notification") : `${count} notification${count === 1 ? "" : "s"}${calledPatient ? " · patient appelé" : ""}`}</span>
    <button ref={closeButton} type="button" onClick={onClose} className="clinical-touch ml-auto min-h-[40px] rounded-full bg-navy px-[14px] py-[7px] font-text text-[12px] font-semibold text-white hover:brightness-125 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44]">Fermer</button>
  </>}>
    <div className="px-[20px] py-[16px]">
      <DoctorCalledPatient />
      {count === 0 ? <EmptyState compact title={calledPatient ? "Aucune autre notification" : "Aucune notification"} description="Les notifications de cette session apparaîtront ici." /> : <ul aria-label="Liste des notifications" className="flex flex-col gap-[8px]">
        {state.notifications.map(item => <li key={item.id} className="flex min-w-0 items-start gap-[10px] rounded-[8px] bg-[#f7f9fb] px-[12px] py-[10px]">
          <span aria-hidden="true" className={`mt-[6px] size-[8px] shrink-0 rounded-full ${item.unread ? "bg-[#7aa700]" : "bg-[#aab4c0]"}`} />
          <div className="min-w-0 flex-1"><p className="break-words font-text text-[13px] font-semibold leading-[1.4] text-[#0b1020]">{item.title}</p><p className="mt-[3px] break-words font-text text-[12px] leading-[1.5] text-[#5c6571]">{item.body}</p><p className="mt-[5px] font-text text-[12px] leading-[1.4] text-[#5c6571]">{item.time}</p></div>
          <button type="button" aria-label={`Masquer la notification : ${item.title}`} onClick={() => { dispatch({ type: "dismissNotification", id: item.id }); requestAnimationFrame(() => closeButton.current?.focus()); }} className="clinical-touch flex size-[40px] min-w-[40px] shrink-0 items-center justify-center rounded-full text-[#5c6571] hover:bg-[#e6ebf2] focus-visible:outline-2 focus-visible:outline-[#232c44]"><X aria-hidden="true" className="size-[15px]" /></button>
        </li>)}
      </ul>}
    </div>
  </Modal>;
}
