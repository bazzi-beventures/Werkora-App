// Reine Hilfen zu den Meldungen im Büro (docs/specs/indirect-materials.md §14.5): Wörter,
// Filter, welche Schritte gehen. Ohne React, damit die Tests sie direkt prüfen.
import type { ImMeldung, ImMeldungErgebnis } from '../../api/admin/indirectMaterialMeldungen'

export const MELDUNG_ART_TEXT: Record<ImMeldung['art'], string> = {
  defekt: 'Defekt', verloren: 'Verloren', mangel: 'Mangel', fehlt: 'Nicht erhalten', einwand: 'Einwand',
}

export const MELDUNG_STATUS_TEXT: Record<ImMeldung['status'], string> = {
  offen: 'Gemeldet', in_arbeit: 'In Arbeit', erledigt: 'Erledigt', zurueckgezogen: 'Zurückgezogen',
}

export const ERGEBNIS_TEXT: Record<ImMeldungErgebnis, string> = {
  repariert: 'Repariert',
  ersetzt: 'Ersetzt',
  ausgeschieden: 'Ausgeschieden',
  gefunden: 'Wiedergefunden',
  kein_mangel: 'Kein Mangel festgestellt',
  sonstiges: 'Sonstiges',
}

/** Pendenz: offen oder in Arbeit (§14.5). */
export function istPendent(m: Pick<ImMeldung, 'status'>): boolean {
  return m.status === 'offen' || m.status === 'in_arbeit'
}

export function kannUebernehmen(m: Pick<ImMeldung, 'status'>): boolean {
  return m.status === 'offen'
}

/** «Erledigen» geht auch direkt aus «offen». */
export function kannErledigen(m: Pick<ImMeldung, 'status'>): boolean {
  return istPendent(m)
}

/** Ein Vorschlag fürs Ergebnis, passend zur Art. */
export function ergebnisVorschlag(art: ImMeldung['art']): ImMeldungErgebnis {
  if (art === 'verloren' || art === 'fehlt') return 'gefunden'
  if (art === 'einwand') return 'sonstiges'
  return 'repariert'
}
