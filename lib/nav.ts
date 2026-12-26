/** Navigation entry of the header pill. Labels are stable internal identifiers. */
export type NavItem = {
  label: string;
  href: string;
};

export const NAV_LABELS: Record<string, string> = {
  Schedule: "Agenda", Waiting: "Salle d’attente", "My patients": "Mes patients",
  Lists: "Mes listes", Workspace: "Mon espace",
  Team: "Équipe", Finances: "Finances", Settings: "Paramètres",
};

export function navLabel(label?: string): string {
  return label && Object.hasOwn(NAV_LABELS, label) ? NAV_LABELS[label] : "";
}
