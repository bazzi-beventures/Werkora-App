// Fahrzeuginventur im Büro (docs/specs/indirect-materials.md §9): Beschriftungen, Vorschläge
// je Abweichung und der Text, was ein Entscheid bucht. Ohne React, damit testbar.
import type { ImInventur, ImInventurPosition, InventurEntscheid } from '../../api/admin/indirectMaterialInventuren'
import type { ImTermin, ImUebersicht } from '../../api/admin/indirectMaterials'
import { IM_KEY, ortAusWert } from './imModell'

export const INVENTUREN_KEY = [...IM_KEY, 'inventuren'] as const

/** Wer zählt, wenn das Büro nichts anderes wählt: die Person am Ort. */
export function vorschlagZaehler(ort: string, uebersicht: ImUebersicht): string {
  const { art, id } = ortAusWert(ort)
  if (art === 'fahrzeug') return uebersicht.fahrzeuge.find(f => f.id === id)?.staff_id ?? ''
  if (art === 'person') return id ?? ''
  return ''
}

export const STATUS_TEXT: Record<ImInventur['status'], string> = {
  offen: 'Offen', eingereicht: 'Eingereicht', abgeschlossen: 'Abgeschlossen', abgebrochen: 'Abgebrochen',
}

export const ABWEICHUNG_TEXT: Record<NonNullable<ImInventurPosition['abweichung']>, string> = {
  fehlt: 'Fehlt', defekt: 'Defekt', mehr: 'Mehr als Soll', fund: 'Gefunden',
}

export const ENTSCHEID_TEXT: Record<InventurEntscheid, string> = {
  bleibt: 'Bleibt, wird gesucht',
  verloren: 'Ausbuchen: verloren',
  gestohlen: 'Ausbuchen: gestohlen',
  entsorgt: 'Ausbuchen: entsorgt',
  defekt: 'Als defekt führen',
  magazin: 'Ins Magazin (defekt)',
  aufnehmen: 'Aufnehmen',
  verwerfen: 'Nicht aufnehmen',
}

export const TERMIN_TEXT: Record<ImTermin['art'], string> = { mfk: 'MFK', service: 'Service', pruefung: 'Prüfung' }

/** Der Entscheid je Zeile: was das Büro gewählt hat, sonst der Vorschlag (erster Eintrag). */
export function entscheidVon(p: ImInventurPosition, gewaehlt: Record<string, InventurEntscheid>): InventurEntscheid | null {
  if (!p.abweichung) return null
  return gewaehlt[p.id] ?? p.entscheid ?? p.entscheide[0] ?? null
}

/** Alle Entscheide für den Abschluss — auch die Vorschläge, damit das Büro sieht, was gilt. */
export function alleEntscheide(positionen: ImInventurPosition[], gewaehlt: Record<string, InventurEntscheid>): Record<string, InventurEntscheid> {
  const out: Record<string, InventurEntscheid> = {}
  for (const p of positionen) {
    const e = entscheidVon(p, gewaehlt)
    if (e) out[p.id] = e
  }
  return out
}

export function standText(c: Pick<ImInventur, 'zeilen' | 'gezaehlt' | 'abweichungen'>): string {
  const teile = [`${c.gezaehlt} von ${c.zeilen} gezählt`]
  if (c.abweichungen) teile.push(c.abweichungen === 1 ? '1 Abweichung' : `${c.abweichungen} Abweichungen`)
  return teile.join(' · ')
}

/** Menge der Abweichung: «2 Stk.», bei Einzelstücken leer. */
export function differenzText(p: Pick<ImInventurPosition, 'fuehrung' | 'differenz'>): string {
  return p.fuehrung === 'menge' && p.differenz ? `${p.differenz} Stk.` : ''
}
