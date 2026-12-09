// Reine Regeln von «Mein Fahrzeug» (docs/specs/indirect-materials.md §8): Texte der
// Kachel, Fälligkeiten, Beschriftungen. Ohne React, damit testbar.
import type { ImMein, MeinFahrzeug, MeinGegenstand, MeinVorgang, MeldungArt } from '../api/indirectMaterialsMein'

export const MELDUNG_TEXT: Record<MeldungArt, string> = { defekt: 'Defekt gemeldet', verloren: 'Verloren gemeldet' }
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
