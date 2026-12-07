// Farbstufen und Alter der Zählabdeckung (CountCoverage.tsx) — rein.

/** Farbstufen wie in §9: rot unter 50 %, orange unter 90 %, grün ab 90 %. */
export function abdeckungFarbe(pct: number | null): string {
  if (pct == null) return 'var(--muted)'
  if (pct < 50) return 'var(--danger)'
  if (pct < 90) return 'var(--warning, #b45309)'
  return 'var(--success, #16a34a)'
}

/** Liegt die Zählung ausserhalb des Fensters? Reine Funktion, damit die
 *  Auswahl für «Kategorie zählen» dieselbe Grenze zieht wie der Server. */
export function alterAusserhalb(iso: string, fensterTage: number, heute = new Date()): boolean {
  const d = new Date(iso)
  if (isNaN(d.getTime())) return true
  return (heute.getTime() - d.getTime()) / 86_400_000 > fensterTage
}
