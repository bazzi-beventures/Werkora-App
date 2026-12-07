// Kurzes Datum für die Terminvorschläge (TerminVorschlagDialog.tsx).

const WOCHENTAGE = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa']

/** «Do 19.11.» */
export function tagKurz(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number)
  const datum = new Date(y, m - 1, d)
  return `${WOCHENTAGE[datum.getDay()]} ${String(d).padStart(2, '0')}.${String(m).padStart(2, '0')}.`
}
