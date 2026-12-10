// Reine Regeln von «Mein Fahrzeug» (docs/specs/indirect-materials.md §8, §14): Texte der
// Kachel, Fälligkeiten, Beschriftungen, die Schritte einer Meldung, der Hinweis-Dialog.
// Ohne React, damit testbar.
import type {
  ImMein, MeineMeldung, MeinFahrzeug, MeinGegenstand, MeinVorgang, MeldungArt,
} from '../api/indirectMaterialsMein'

export const MELDUNG_ART: Record<MeldungArt, string> = {
  defekt: 'Defekt', verloren: 'Verloren', mangel: 'Mangel', fehlt: 'Nicht erhalten', einwand: 'Einwand',
}
export const VORGANG_TEXT: Record<MeinVorgang['art'], string> = {
  uebergabe: 'Übergabe bestätigen', ruecknahme: 'Rücknahme bestätigen',
}

/** «Mein Fahrzeug», ohne Fahrzeug «Mein Werkzeug» (§8). */
export function kachelTitel(mein: ImMein): string {
  return mein.fahrzeuge.length ? 'Mein Fahrzeug' : 'Mein Werkzeug'
}

export function fahrzeugName(f: Pick<MeinFahrzeug, 'name' | 'kennzeichen'>): string {
  return f.kennzeichen ? `${f.name} (${f.kennzeichen})` : f.name
}

/** Steht etwas an (Unterschrift oder Inventur)? Färbt die Kachel wie eine Aufgabe. */
export function stehtAn(mein: ImMein): boolean {
  return mein.offene_vorgaenge.length > 0 || mein.inventuren.length > 0
}

/** Die Zeile unter dem Titel: was ansteht vor dem, was da ist. */
export function kachelText(mein: ImMein): string {
  const offen = mein.offene_vorgaenge.length
  if (offen === 1) return `${VORGANG_TEXT[mein.offene_vorgaenge[0].art]} — bitte unterschreiben`
  if (offen > 1) return `${offen} Vorgänge zum Unterschreiben`
  const inventuren = mein.inventuren.length
  if (inventuren === 1) return `Inventur ausfüllen: ${mein.inventuren[0].ort_name}`
  if (inventuren > 1) return `${inventuren} Inventuren ausfüllen`
  const teile: string[] = mein.fahrzeuge.map(fahrzeugName)
  if (mein.persoenlich.length) {
    teile.push(mein.persoenlich.length === 1 ? '1 Werkzeug bei dir' : `${mein.persoenlich.length} Werkzeuge bei dir`)
  }
  return teile.join(' · ')
}

export function datum(iso: string | null | undefined): string {
  if (!iso) return ''
  const d = new Date(`${String(iso).slice(0, 10)}T00:00:00`)
  return Number.isNaN(d.getTime()) ? String(iso) : d.toLocaleDateString('de-CH')
}

/** Erreicht oder vorbei: das Datum ist heute oder früher. */
export function faellig(iso: string | null | undefined, heute: string): boolean {
  return !!iso && String(iso).slice(0, 10) <= heute
}

/** Die Termine am Fahrzeug, die es hat (MFK, Service). */
export function termine(f: MeinFahrzeug): { label: string; datum: string; iso: string }[] {
  const out: { label: string; datum: string; iso: string }[] = []
  if (f.mfk_faellig_am) out.push({ label: 'MFK', datum: datum(f.mfk_faellig_am), iso: f.mfk_faellig_am })
  if (f.service_faellig_am) out.push({ label: 'Service', datum: datum(f.service_faellig_am), iso: f.service_faellig_am })
  return out
}

export function menge(g: Pick<MeinGegenstand, 'fuehrung' | 'menge'>): string {
  return g.fuehrung === 'menge' ? `${g.menge} Stk.` : ''
}

export function nummern(g: Pick<MeinGegenstand, 'inventar_nr' | 'seriennummer'>): string {
  return [g.inventar_nr && `Nr. ${g.inventar_nr}`, g.seriennummer && `SN ${g.seriennummer}`].filter(Boolean).join(' · ')
}

// ─── Meldungen (§14.5) ──────────────────────────────────────

type Status = MeineMeldung['status']

/** Ältere Lesepakete haben keine Meldungen. */
export function meldungenVon(mein: ImMein): MeineMeldung[] {
  return mein.meldungen ?? []
}

/** Am Gegenstand: «Defekt gemeldet», «Defekt · in Arbeit». */
export function gemeldetText(g: Pick<MeinGegenstand, 'gemeldet' | 'meldung_status'>): string {
  if (!g.gemeldet) return ''
  return g.meldung_status === 'in_arbeit' ? `${MELDUNG_ART[g.gemeldet]} · in Arbeit` : `${MELDUNG_ART[g.gemeldet]} gemeldet`
}

/** Die drei Schritte; «zurückgezogen» steht für sich. */
export const SCHRITTE: { status: Status; label: string }[] = [
  { status: 'offen', label: 'Gemeldet' },
  { status: 'in_arbeit', label: 'In Arbeit' },
  { status: 'erledigt', label: 'Erledigt' },
]

export function schrittIndex(status: Status): number {
  return SCHRITTE.findIndex(s => s.status === status)
}

export const ERGEBNIS_WORT: Record<NonNullable<MeineMeldung['ergebnis']>, string> = {
  repariert: 'Repariert',
  ersetzt: 'Ersetzt',
  ausgeschieden: 'Ausgeschieden',
  gefunden: 'Wiedergefunden',
  kein_mangel: 'Kein Mangel festgestellt',
  sonstiges: 'Erledigt',
}

/** Der Satz unter den Schritten. */
export function schrittSatz(m: Pick<MeineMeldung, 'status' | 'uebernommen_at' | 'ergebnis' | 'zurueckgezogen_grund'>): string {
  switch (m.status) {
    case 'offen': return 'Das Büro sieht deine Meldung und meldet sich.'
    case 'in_arbeit': return `Das Büro kümmert sich seit ${datum(m.uebernommen_at)}. Stimmt etwas nicht mehr, melde dich im Büro.`
    case 'erledigt': return m.ergebnis ? ERGEBNIS_WORT[m.ergebnis] : 'Erledigt'
    default: return m.zurueckgezogen_grund ? `Zurückgezogen: ${m.zurueckgezogen_grund}` : 'Zurückgezogen'
  }
}

/** Die Nachricht des Büros, die zum aktuellen Schritt gehört. */
export function bueroNachricht(m: Pick<MeineMeldung, 'status' | 'buero_notiz' | 'erledigt_notiz'>): string | null {
  if (m.status === 'erledigt') return m.erledigt_notiz ?? m.buero_notiz
  if (m.status === 'in_arbeit') return m.buero_notiz
  return null
}

/** Ändern und Zurückziehen nur, solange das Büro sie nicht übernommen hat. */
export function aenderbar(m: Pick<MeineMeldung, 'status'>): boolean {
  return m.status === 'offen'
}

/** Die Art lässt sich nur zwischen «Defekt» und «Verloren» wechseln (nicht bei Meldungen
 *  aus einer Bestätigung und nicht am Fahrzeug). */
export function artWaehlbar(m: Pick<MeineMeldung, 'art' | 'vehicle_id'>): boolean {
  return !m.vehicle_id && (m.art === 'defekt' || m.art === 'verloren')
}

/** Was nach dem Melden steht (§14.5). */
export function nachMeldenText(art: MeldungArt): string {
  const satz = 'Gemeldet. Das Büro sieht die Meldung sofort. Du siehst hier, sobald es sie übernimmt und was daraus wird.'
  return art === 'defekt' ? `${satz} Ein defektes Gerät bitte nicht weiter benutzen.` : satz
}

// ─── Hinweis-Dialog auf dem Startbildschirm (§14.3) ─────────

const SPAETER_KEY = 'mein-fahrzeug-spaeter'

/** «Später» gilt für diese Sitzung und diesen Vorgang (sessionStorage, kein localStorage). */
export function spaeterGewaehlt(speicher: Pick<Storage, 'getItem'> = sessionStorage): Set<string> {
  try {
    const roh: unknown = JSON.parse(speicher.getItem(SPAETER_KEY) ?? '[]')
    return new Set(Array.isArray(roh) ? roh.filter((x): x is string => typeof x === 'string') : [])
  } catch {
    return new Set()
  }
}

export function merkeSpaeter(id: string, speicher: Pick<Storage, 'getItem' | 'setItem'> = sessionStorage): void {
  try {
    speicher.setItem(SPAETER_KEY, JSON.stringify([...spaeterGewaehlt(speicher), id]))
  } catch {
    // Privater Modus ohne Speicher: dann kommt der Dialog eben wieder.
  }
}

/** Der Vorgang, zu dem der Dialog aufpoppt: der erste offene, nicht auf «Später» gesetzte —
 *  nur online und nicht aus dem Lesepaket (Bestätigen ist offline gesperrt). */
export function hinweisVorgang(mein: ImMein, online: boolean, offline: boolean, spaeter: Set<string>): MeinVorgang | null {
  if (!online || offline) return null
  return mein.offene_vorgaenge.find(v => !spaeter.has(v.id)) ?? null
}
