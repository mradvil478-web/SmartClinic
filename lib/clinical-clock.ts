/** Heure locale de saisie, non assimilée à l'heure d'un événement clinique ancien. */
export function clinicalClock() {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return { date: `${now.getFullYear()}-${pad(now.getMonth()+1)}-${pad(now.getDate())}`, time: `${pad(now.getHours())}:${pad(now.getMinutes())}` };
}
