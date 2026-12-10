// Reine Hilfen zu Übergabe und Rücknahme (docs/specs/indirect-materials.md §7): Wörter,
// Auswahl aus dem Magazin, Zeilen für die Anfrage. Ohne React, damit die Tests sie
// direkt prüfen.
import type { ImStammsatz } from '../../api/admin/indirectMaterials'
import type {
  ImAnnahme, ImErgebnis, ImPosition, ImPositionAnfrage, ImQuelle, ImUebergabe, ImUebergabeArt, ImUebergabeStatus,
} from '../../api/admin/indirectMaterialUebergaben'
import { datumZeit } from './imModell'

export const ART_TEXT: Record<ImUebergabeArt, string> = { uebergabe: 'Übergabe', ruecknahme: 'Rücknahme' }

export const STATUS_TEXT: Record<ImUebergabeStatus, string> = {
  offen: 'Offen',
  bestaetigt: 'Bestätigt',
  ohne_bestaetigung: 'Ohne Bestätigung',
  storniert: 'Storniert',
}

export const QUELLE_TEXT: Record<ImQuelle, string> = {
  fahrzeug: 'Fahrzeug', magazin: 'Magazin', person: 'bei der Person',
}

export const ERGEBNIS_TEXT: Record<ImErgebnis, string> = { zurueck: 'Zurück', fehlt: 'Fehlt', defekt: 'Defekt' }

/** Die Antwort der Person je Zeile (§14.4), wie das Büro sie liest. */
export function annahmeText(art: ImUebergabeArt, annahme: ImAnnahme | null | undefined, text?: string | null): string {
  if (!annahme) return ''
  const wort = art === 'ruecknahme'
    ? (annahme === 'ok' ? 'Stimmt' : 'Stimmt nicht')
    : ({ ok: 'In Ordnung', mangel: 'Mangel', fehlt: 'Nicht erhalten' } as const)[annahme]
  return text ? `${wort}: ${text}` : wort
}

/** Eine Zeile ist eindeutig über Stück und Herkunft. */
export function zeilenSchluessel(p: Pick<ImPosition, 'indirect_material_id' | 'quelle'>): string {
  return `${p.indirect_material_id}:${p.quelle}`
}

/** Persönliches Werkzeug aus dem Magazin (nur Übergabe): aktive Stücke mit Bestand im
 *  Magazin, die noch nicht in der Liste stehen. `verfuegbar` ist die Menge dort. */
export function magazinAuswahl(
  materialien: ImStammsatz[], liste: Pick<ImPosition, 'indirect_material_id' | 'quelle'>[],
): { s: ImStammsatz; verfuegbar: number }[] {
  const drin = new Set(liste.filter(p => p.quelle === 'magazin').map(p => p.indirect_material_id))
  return materialien
    .filter(s => s.is_active && !drin.has(s.id))
    .map(s => ({ s, verfuegbar: s.orte.find(o => o.ort_art === 'magazin')?.menge ?? 0 }))
    .filter(x => x.verfuegbar > 0)
    .sort((a, b) => a.s.bezeichnung.localeCompare(b.s.bezeichnung, 'de'))
}

/** Eine Position aus dem Magazin, wie der Vorschlag sie liefern würde. */
export function magazinPosition(s: ImStammsatz, menge: number): ImPosition {
  return {
    indirect_material_id: s.id, bezeichnung: s.bezeichnung, kategorie: s.kategorie,
    inventar_nr: s.inventar_nr, seriennummer: s.seriennummer, fuehrung: s.fuehrung,
    zustand: s.zustand, menge: s.fuehrung === 'einzeln' ? 1 : menge, quelle: 'magazin', ergebnis: null,
  }
}

export function zuAnfrage(art: ImUebergabeArt, liste: ImPosition[]): ImPositionAnfrage[] {
  return liste.map(p => ({
    indirect_material_id: p.indirect_material_id, menge: p.menge, quelle: p.quelle,
    ergebnis: art === 'ruecknahme' ? (p.ergebnis ?? 'zurueck') : null,
  }))
}

/** Was in der Liste unter «Status» steht. */
export function abschlussText(v: ImUebergabe): string {
  if (v.status === 'offen') return 'Wartet auf Bestätigung'
  if (v.status === 'bestaetigt') {
    const wie = v.bestaetigt_art === 'papier' ? 'auf Papier' : v.bestaetigt_art === 'app' ? 'in der App' : 'vor Ort'
    return `Bestätigt ${wie}${v.bestaetigt_am ? `, ${datumZeit(v.bestaetigt_am)}` : ''}`
  }
  if (v.status === 'ohne_bestaetigung') return `Ohne Bestätigung${v.ohne_grund ? `: ${v.ohne_grund}` : ''}`
  return STATUS_TEXT[v.status]
}

export type UebergabeFilter = 'offen' | 'alle'

export function filtereUebergaben(
  liste: ImUebergabe[], f: UebergabeFilter, suche: string, vehicleId?: string,
): ImUebergabe[] {
  const q = suche.trim().toLowerCase()
  return liste.filter(v => {
    if (f === 'offen' && v.status !== 'offen') return false
    if (vehicleId && v.vehicle_id !== vehicleId) return false
    if (!q) return true
    return [v.staff_name, v.vehicle_name].some(t => (t ?? '').toLowerCase().includes(q))
  })
}
