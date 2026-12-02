/**
 * Gerüstfächer eines Projekts (Feature «geruestfach»): ein Projekt kann Material
 * in mehreren Fächern des Gerüstlagers haben. Ein Fach ist ein kurzer Name — ein
 * Code wie «2C» oder «14», aber auch «Garage 1» (WW-118): Buchstaben in der
 * getippten Schreibweise, Ziffern, Leerzeichen, - . /, höchstens 30 Zeichen.
 * Nicht zu verwechseln mit dem Lagerort der Inventur.
 *
 * Das Muster steht wortgleich in services/geruestfach.py (Backend) und im CHECK
 * der Migration 20261202c_geruestfach_namen.sql. Wer es ändert, zieht alle drei
 * nach.
 */
export const GERUESTFACH_PATTERN = /^[0-9A-Za-zÄÖÜäöü][0-9A-Za-zÄÖÜäöü ./-]{0,29}$/
export const MAX_GERUESTFAECHER = 20

/** Ein Fach in Normalform (getrimmt, Leerraum innen einfach; Schreibweise bleibt) oder `null`. */
export function normalizeGeruestfach(raw: string): string | null {
  const value = raw.trim().replace(/\s+/g, ' ')
  return GERUESTFACH_PATTERN.test(value) ? value : null
}

const gleich = (a: string, b: string) => a.toLocaleLowerCase('de-CH') === b.toLocaleLowerCase('de-CH')

/**
 * Freitext aus dem Eingabefeld in Fächer zerlegen. Getrennt wird an Komma und
 * Semikolon — nicht mehr am Leerzeichen, seit ein Fach «Garage 1» heissen darf
 * (WW-118). `invalid` hält fest, was nicht dem Muster entspricht, damit die Maske
 * es anzeigen kann statt es still zu verschlucken.
 */
export function parseGeruestfaecherInput(raw: string): { valid: string[]; invalid: string[] } {
  const valid: string[] = []
  const invalid: string[] = []
  for (const part of raw.split(/[,;\n]+/)) {
    if (!part.trim()) continue
    const fach = normalizeGeruestfach(part)
    if (fach === null) invalid.push(part.trim())
    else if (!valid.some(v => gleich(v, fach))) valid.push(fach)
  }
  return { valid, invalid }
}

/** Neue Fächer anhängen — ohne Duplikate (Gross-/Kleinschreibung egal), Reihenfolge bleibt, Obergrenze gilt. */
export function addGeruestfaecher(current: string[], added: string[]): string[] {
  const result = [...current]
  for (const fach of added) {
    if (result.length >= MAX_GERUESTFAECHER) break
    if (!result.some(v => gleich(v, fach))) result.push(fach)
  }
  return result
}

/** Anzeige für die Monteur-App: «2C · 14». Leer, wenn keine Fächer gepflegt sind. */
export function formatGeruestfaecher(faecher: string[] | null | undefined): string {
  return (faecher ?? []).join(' · ')
}
