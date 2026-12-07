// Mengen-Eingabe des Zähl-Assistenten (CountWizard.tsx).

/** Komma als Dezimaltrenner: Auf der Schweizer Handytastatur liegt es näher
 *  als der Punkt, und `parseFloat('2,5')` wäre sonst stillschweigend 2. */
export function parseMenge(roh: string): number | null {
  const t = roh.trim().replace(',', '.')
  if (t === '') return null
  const n = Number(t)
  return Number.isFinite(n) && n >= 0 ? n : null
}
