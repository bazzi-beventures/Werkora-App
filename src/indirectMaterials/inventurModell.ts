// Reine Regeln der Fahrzeuginventur (docs/specs/indirect-materials.md §9), geteilt von der
// Monteur-App und dem Büro: Zählstand führen, in die Anfrage übersetzen, Beschriftungen.
// Bei einem Einzelstück wählt man vorhanden / fehlt / defekt, bei einem Mengenartikel
// zählt man die Ist-Menge; den Befund leitet dort der Server ab.
import type { InventurBefund, InventurErfassung, MeinInventurPosition } from '../api/indirectMaterialsMein'

export type ZaehlPosition = Pick<MeinInventurPosition,
  'id' | 'bezeichnung' | 'inventar_nr' | 'seriennummer' | 'fuehrung' | 'soll_menge' | 'ist_menge' | 'befund' | 'notiz'>
export type EinzelBefund = Exclude<InventurBefund, 'fund'>

export interface ZaehlZeile { befund: EinzelBefund | null; ist: string; notiz: string }
export type Zaehlstand = Record<string, ZaehlZeile>
export interface FundZeile { bezeichnung: string; ist: string; notiz: string }

export const BEFUND_TEXT: Record<InventurBefund, string> = {
  ok: 'Vorhanden', fehlt: 'Fehlt', defekt: 'Defekt', fund: 'Gefunden',
}
export const EINZEL_BEFUNDE: EinzelBefund[] = ['ok', 'fehlt', 'defekt']

export function startStand(positionen: ZaehlPosition[]): Zaehlstand {
  const stand: Zaehlstand = {}
  for (const p of positionen) {
    stand[p.id] = {
      befund: p.fuehrung === 'einzeln' && p.befund && p.befund !== 'fund' ? p.befund : null,
      ist: p.fuehrung === 'menge' && p.ist_menge != null ? String(p.ist_menge) : '',
      notiz: p.notiz ?? '',
    }
  }
  return stand
}

function zahl(text: string): number | null {
  const t = text.trim().replace(',', '.')
  if (!t) return null
  const n = Number(t)
  return Number.isFinite(n) && n >= 0 ? n : null
}

export function gezaehlt(p: ZaehlPosition, z: ZaehlZeile | undefined): boolean {
  if (!z) return false
  return p.fuehrung === 'einzeln' ? z.befund !== null : zahl(z.ist) !== null
}

export function offeneZeilen(positionen: ZaehlPosition[], stand: Zaehlstand): number {
  return positionen.filter(p => !gezaehlt(p, stand[p.id])).length
}

/** Weicht die Zeile vom Soll ab? Für die Hervorhebung beim Zählen. */
export function weichtAb(p: ZaehlPosition, z: ZaehlZeile | undefined): boolean {
  if (!z) return false
  if (p.fuehrung === 'einzeln') return z.befund === 'fehlt' || z.befund === 'defekt'
  const ist = zahl(z.ist)
  return ist !== null && ist !== p.soll_menge
}

export function zuErfassung(positionen: ZaehlPosition[], stand: Zaehlstand, funde: FundZeile[],
  einreichen: boolean): InventurErfassung {
  return {
    positionen: positionen.map(p => {
      const z = stand[p.id] ?? { befund: null, ist: '', notiz: '' }
      return {
        id: p.id,
        befund: p.fuehrung === 'einzeln' ? z.befund : null,
        ist_menge: p.fuehrung === 'menge' ? zahl(z.ist) : null,
        notiz: z.notiz.trim() || null,
      }
    }),
    funde: funde.filter(f => f.bezeichnung.trim()).map(f => ({
      bezeichnung: f.bezeichnung.trim(), ist_menge: zahl(f.ist), notiz: f.notiz.trim() || null,
    })),
    einreichen,
  }
}

export function sollText(p: Pick<ZaehlPosition, 'fuehrung' | 'soll_menge' | 'inventar_nr' | 'seriennummer'>): string {
  return [p.inventar_nr && `Nr. ${p.inventar_nr}`, p.seriennummer && `SN ${p.seriennummer}`,
    p.fuehrung === 'menge' && `Soll ${p.soll_menge} Stk.`].filter(Boolean).join(' · ')
}
