// Reine Hilfen des Reiters «Indirect Materials» (docs/specs/indirect-materials.md §6):
// Ortswahl, Standort-Text, Filter, Wörter. Ohne React, damit die Tests sie direkt prüfen.
import type {
  ImAusscheideGrund, ImBuchung, ImBuchungsGrund, ImFahrzeug, ImFahrzeugArt, ImOrtArt, ImPerson, ImStammsatz, ImZustand,
} from '../../api/admin/indirectMaterials'

export const IM_KEY = ['indirect-materials'] as const

export const FAHRZEUG_ARTEN: Record<ImFahrzeugArt, string> = {
  lieferwagen: 'Lieferwagen',
  personenwagen: 'Personenwagen',
  lastwagen: 'Lastwagen',
  anhaenger: 'Anhänger',
  sonstiges: 'Sonstiges',
}

export const ZUSTAENDE: Record<ImZustand, string> = {
  ok: 'In Ordnung',
  defekt: 'Defekt',
  in_reparatur: 'In Reparatur',
}

export const AUSSCHEIDE_GRUENDE: Record<ImAusscheideGrund, string> = {
  verloren: 'Verloren',
  gestohlen: 'Gestohlen',
  entsorgt: 'Entsorgt',
  verkauft: 'Verkauft',
}

/** Gründe im Journal, wie die Migration sie kennt (CHECK auf `grund`). */
export const BEWEGUNGS_GRUENDE: Record<string, string> = {
  neu: 'Neu erfasst',
  zuteilung: 'Zugeteilt',
  rueckgabe: 'Zurückgegeben',
  defekt: 'Defekt',
  verloren: 'Verloren',
  gestohlen: 'Gestohlen',
  entsorgt: 'Entsorgt',
  verkauft: 'Verkauft',
  inventur: 'Inventur',
  korrektur: 'Korrektur',
}

// ─── Orte: Magazin, Fahrzeug oder Person (E4) ───────────────

/** Ein Ort als Wert eines `<select>`: `magazin`, `fahrzeug:<id>`, `person:<id>`. */
export function ortWert(art: ImOrtArt, id: string | null): string {
  return art === 'magazin' || !id ? 'magazin' : `${art}:${id}`
}

export function ortAusWert(wert: string): { art: ImOrtArt; id: string | null } {
  const [art, ...rest] = wert.split(':')
  const id = rest.join(':')
  if ((art === 'fahrzeug' || art === 'person') && id) return { art, id }
  return { art: 'magazin', id: null }
}

export interface OrtGruppe {
  label: string
  optionen: { wert: string; label: string }[]
}

/** Auswahl für «Standort» und «Nach»: Magazin, aktive Fahrzeuge, aktive Personen.
 *  Ein inaktiver Ort bleibt wählbar, wenn er schon gewählt ist (`behalten`) — sonst
 *  verschwände er beim Bearbeiten still aus dem Feld. */
export function ortGruppen(fahrzeuge: ImFahrzeug[], personen: ImPerson[], behalten?: string): OrtGruppe[] {
  const fz = fahrzeuge
    .filter(f => f.is_active || ortWert('fahrzeug', f.id) === behalten)
    .map(f => ({ wert: ortWert('fahrzeug', f.id), label: fahrzeugName(f) }))
  const ps = personen
    .filter(p => p.is_active || ortWert('person', p.id) === behalten)
    .map(p => ({ wert: ortWert('person', p.id), label: p.name }))
  return [
    { label: '', optionen: [{ wert: 'magazin', label: 'Magazin' }] },
    ...(fz.length ? [{ label: 'Fahrzeuge', optionen: fz }] : []),
    ...(ps.length ? [{ label: 'Personen', optionen: ps }] : []),
  ]
}

export function fahrzeugName(f: Pick<ImFahrzeug, 'name' | 'kennzeichen'>): string {
  return f.kennzeichen ? `${f.name} (${f.kennzeichen})` : f.name
}

export function menge(v: number): string {
  return Number.isInteger(v) ? String(v) : v.toFixed(2).replace(/0+$/, '').replace(/\.$/, '')
}

/** Spalte «Standort» (§6.2): beim Einzelstück der Ort, beim Mengenartikel die
 *  Verteilung «2 Bus 3 · 1 Magazin». */
export function standortText(s: ImStammsatz): string {
  if (!s.is_active) {
    return s.ausscheide_grund ? `Ausgeschieden (${AUSSCHEIDE_GRUENDE[s.ausscheide_grund]})` : 'Ausgeschieden'
  }
  if (s.orte.length === 0) return '—'
  if (s.fuehrung === 'einzeln') return s.orte[0].ort_name
  return s.orte.map(o => `${menge(o.menge)} ${o.ort_name}`).join(' · ')
}

// ─── Filter der Werkzeugliste ───────────────────────────────

export type ImStatusFilter = 'aktiv' | 'ausgeschieden' | 'alle'

export interface WerkzeugFilter {
  suche: string
  kategorie: string
  /** '' = alle, sonst ein `ortWert`. */
  standort: string
  zustand: '' | ImZustand
  status: ImStatusFilter
}

export const LEERER_FILTER: WerkzeugFilter = { suche: '', kategorie: '', standort: '', zustand: '', status: 'aktiv' }

export function filtereWerkzeug(liste: ImStammsatz[], f: WerkzeugFilter): ImStammsatz[] {
  const q = f.suche.trim().toLowerCase()
  return liste.filter(s => {
    if (f.status === 'aktiv' && !s.is_active) return false
    if (f.status === 'ausgeschieden' && s.is_active) return false
    if (f.kategorie && s.kategorie !== f.kategorie) return false
    if (f.zustand && s.zustand !== f.zustand) return false
    if (f.standort && !s.orte.some(o => ortWert(o.ort_art, o.ort_id) === f.standort)) return false
    if (!q) return true
    return [s.bezeichnung, s.inventar_nr, s.seriennummer, s.hersteller, s.typ]
      .some(t => (t ?? '').toLowerCase().includes(q))
  })
}

// ─── Fahrzeuge ──────────────────────────────────────────────

export type FahrzeugFilter = 'aktiv' | 'ohne_person' | 'inaktiv' | 'alle'

export function filtereFahrzeuge(liste: ImFahrzeug[], f: FahrzeugFilter, suche: string): ImFahrzeug[] {
  const q = suche.trim().toLowerCase()
  return liste.filter(v => {
    if (f === 'aktiv' && !v.is_active) return false
    if (f === 'ohne_person' && (!v.is_active || v.staff_id)) return false
    if (f === 'inaktiv' && v.is_active) return false
    if (!q) return true
    return [v.name, v.kennzeichen, v.marke_modell, v.staff_name].some(t => (t ?? '').toLowerCase().includes(q))
  })
}

/** Ein Datum (YYYY-MM-DD) als «12.03.2027»; `vorbei`, wenn es vor `heute` liegt. */
export function faelligkeit(datum: string | null, heute: string): { text: string; vorbei: boolean } | null {
  if (!datum) return null
  const [j, m, t] = datum.slice(0, 10).split('-')
  return { text: `${t}.${m}.${j}`, vorbei: datum.slice(0, 10) < heute }
}

export function datumZeit(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return d.toLocaleString('de-CH', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })
}

// ─── Buchen ────────────────────────────────────────────────

/** Ohne eigene Wahl: ins Magazin heisst Rückgabe, sonst Zuteilung. */
export function grundAutomatisch(art: ImBuchung['art'], nach: string): ImBuchungsGrund {
  if (art === 'zugang') return 'neu'
  if (art === 'abgang') return 'defekt'
  return nach === 'magazin' ? 'rueckgabe' : 'zuteilung'
}

// ─── Direktsprung (§6, `parseSprung` in MaterialsScreen) ────

export type ImSprung =
  | { ansicht: 'werkzeug'; standort?: string }
  | { ansicht: 'fahrzeuge'; fahrzeugId?: string }
  | { ansicht: 'uebergaben' }
  | { ansicht: 'meldungen' }
  | { ansicht: 'inventuren' }

/** `''` → Werkzeug, `'person:<id>'` → Werkzeug bei dieser Person, `'fahrzeuge'` →
 *  Fahrzeugliste, `'fahrzeug:<id>'` → das Fahrzeug offen, `'uebergaben'` → Übergaben,
 *  `'meldungen'` → Meldungen aus der App, `'inventuren'`/`'termine'` → Inventur mit Terminen. */
export function parseImSprung(rest: string): ImSprung {
  const nach = (praefix: string) => rest.slice(praefix.length).trim()
  if (rest === 'fahrzeuge') return { ansicht: 'fahrzeuge' }
  if (rest === 'uebergaben') return { ansicht: 'uebergaben' }
  if (rest === 'meldungen') return { ansicht: 'meldungen' }
  if (rest === 'inventuren' || rest === 'termine') return { ansicht: 'inventuren' }
  if (rest.startsWith('fahrzeug:')) {
    const id = nach('fahrzeug:')
    return id ? { ansicht: 'fahrzeuge', fahrzeugId: id } : { ansicht: 'fahrzeuge' }
  }
  if (rest.startsWith('person:') && nach('person:')) {
    return { ansicht: 'werkzeug', standort: ortWert('person', nach('person:')) }
  }
  return { ansicht: 'werkzeug' }
}

/** Leere Eingabe als null — der Server speichert sonst einen leeren Text. */
export function leerZuNull(v: string): string | null {
  const t = v.trim()
  return t ? t : null
}
