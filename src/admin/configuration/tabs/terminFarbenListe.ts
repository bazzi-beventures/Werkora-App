import { TERMIN_FARBE_LABEL_MAXLEN } from '../../../api/admin/tenant'

// Prüfen und Umschalten der Terminfarben-Liste (TerminFarbenTab.tsx) — rein.

export interface Zeile { key?: string; label: string; color: string; standard?: boolean; markierung?: boolean }

export function fehlerDerListe(zeilen: Zeile[]): string {
  const namen = zeilen.map(z => z.label.trim())
  if (namen.some(n => !n)) return 'Jede Farbe braucht einen Namen — Zeile ausfüllen oder entfernen.'
  if (namen.some(n => n.length > TERMIN_FARBE_LABEL_MAXLEN)) {
    return `Ein Name darf höchstens ${TERMIN_FARBE_LABEL_MAXLEN} Zeichen haben.`
  }
  const gesehen = new Set<string>()
  for (const n of namen) {
    if (gesehen.has(n.toLowerCase())) return `«${n}» steht doppelt in der Liste.`
    gesehen.add(n.toLowerCase())
  }
  if (zeilen.some(z => z.standard && z.markierung)) {
    return 'Die Standardfarbe kann nicht zugleich die Markierung sein — eine andere Zeile wählen.'
  }
  return ''
}

/** Genau eine Zeile (oder keine, -1) als Standard für Kundeneinsätze. */
export function standardSetzen(zeilen: Zeile[], index: number): Zeile[] {
  return zeilen.map((z, i) => ({ ...z, standard: i === index }))
}

/** Genau eine Zeile (oder keine, -1) als Markierung für alle Termin-Typen (§9). */
export function markierungSetzen(zeilen: Zeile[], index: number): Zeile[] {
  return zeilen.map((z, i) => ({ ...z, markierung: i === index }))
}
