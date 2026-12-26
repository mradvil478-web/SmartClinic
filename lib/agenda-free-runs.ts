import type { ScheduleSlot } from "./mock-data";

/**
 * Les plages libres de la vue Jour.
 *
 * Une journée à créneaux de 15 minutes produit trente lignes « Créneau libre » qui noient les
 * rendez-vous réels. Deux créneaux libres qui se suivent chez le même médecin forment donc une
 * *plage* : une ligne de résumé (« 8 créneaux libres · 09:00 – 10:45 ») que l'écran déploie en une
 * pastille par heure. Aucune heure ne disparaît : elle reste réservable d'un seul geste.
 *
 * Règles de découpage, dans cet ordre :
 *  - un créneau réservé est toujours une ligne à part entière (il coupe la plage) ;
 *  - un créneau libre non réservable (hors horaires, médecin archivé) n'est pas proposé et coupe la
 *    plage : on ne résume jamais par-dessus un trou ;
 *  - deux créneaux libres se suivent dans la plage s'ils sont du même médecin et séparés de 30
 *    minutes au plus (la plus longue durée de créneau paramétrable) ;
 *  - une plage d'un seul créneau s'affiche comme une ligne ordinaire : le résumé n'apporte rien.
 */

/** Une suite de créneaux libres retenus pour l'affichage résumé. */
export type FreeRun = { key: string; slots: ScheduleSlot[] };

/** Un élément de la liste du jour : une ligne de rendez-vous, ou une plage libre. */
export type DayListItem =
  | { kind: "slot"; slot: ScheduleSlot }
  | { kind: "run"; run: FreeRun };

/** Au-delà de cette durée, deux créneaux libres ne sont plus « la même plage ». */
export const MAX_RUN_GAP_MINUTES = 30;

/** En dessous, le résumé coûte plus de place qu'il n'en fait gagner. */
export const RUN_SUMMARY_THRESHOLD = 3;

const minutes = (time: string) => {
  const [hours, mins] = time.split(":").map(Number);
  return Number.isFinite(hours) && Number.isFinite(mins) ? hours * 60 + mins : NaN;
};

export function dayListItems(
  periodSlots: ScheduleSlot[],
  periodId: string,
  isBooked: (slot: ScheduleSlot) => boolean,
  isBookable: (slot: ScheduleSlot) => boolean,
  doctorOf: (slot: ScheduleSlot) => string,
): DayListItem[] {
  const items: DayListItem[] = [];
  /* the run being filled; `null` closes it, so no summary ever bridges a hole */
  let open: FreeRun | null = null;
  for (const slot of periodSlots) {
    if (isBooked(slot)) {
      items.push({ kind: "slot", slot });
      open = null;
      continue;
    }
    /* a free slot outside the clinic's hours is not offered, the way the grid hides it */
    if (!isBookable(slot)) {
      open = null;
      continue;
    }
    const tail = open?.slots[open.slots.length - 1];
    const gap = tail ? minutes(slot.time) - minutes(tail.time) : NaN;
    if (open && tail && doctorOf(slot) === doctorOf(tail) && gap > 0 && gap <= MAX_RUN_GAP_MINUTES) {
      open.slots.push(slot);
      continue;
    }
    open = { key: `${periodId}:${slot.id}`, slots: [slot] };
    items.push({ kind: "run", run: open });
  }
  return items;
}

/** Le résumé vaut-il la peine ? En dessous du seuil, la ligne ordinaire reste plus claire. */
export const isSummarisedRun = (run: FreeRun) => run.slots.length >= RUN_SUMMARY_THRESHOLD;
