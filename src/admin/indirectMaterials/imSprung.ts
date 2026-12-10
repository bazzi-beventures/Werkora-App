// Direktsprünge zu Betriebsmaterial (docs/specs/indirect-materials.md §14.2). Die Pflege
// liegt unter Stammdaten → «Material / Lager» (Reiter «Werkzeug & Geräte», «Fahrzeuge»),
// die Vorgänge unter Operativ → «Betriebsmaterial». Ohne React, damit die Tests sie
// direkt prüfen.
import { ortWert } from './imModell'

// ─── Stammdaten: `materials` ────────────────────────────────

export type ImStammSprung =
  | { ansicht: 'werkzeug'; standort?: string; materialId?: string }
  | { ansicht: 'fahrzeuge'; fahrzeugId?: string }

/** `werkzeug`, `werkzeug:<materialId>`, `werkzeug:person:<staffId>`, `fahrzeuge`,
 *  `fahrzeuge:<vehicleId>`; alles andere ist kein Ziel hier (null). */
export function parseStammSprung(ziel: string): ImStammSprung | null {
  const [kopf, ...rest] = ziel.split(':')
  const id = rest.join(':').trim()
  if (kopf === 'fahrzeuge') return id ? { ansicht: 'fahrzeuge', fahrzeugId: id } : { ansicht: 'fahrzeuge' }
  if (kopf !== 'werkzeug') return null
  if (id.startsWith('person:')) {
    const staffId = id.slice('person:'.length).trim()
    return staffId ? { ansicht: 'werkzeug', standort: ortWert('person', staffId) } : { ansicht: 'werkzeug' }
  }
  return id ? { ansicht: 'werkzeug', materialId: id } : { ansicht: 'werkzeug' }
}

// ─── Vorgänge: `indirect-materials` ─────────────────────────

export type VorgangReiter = 'uebergaben' | 'meldungen' | 'inventuren' | 'termine'

export const VORGANG_REITER: readonly VorgangReiter[] = ['uebergaben', 'meldungen', 'inventuren', 'termine']

export interface ImVorgangSprung {
  reiter: VorgangReiter
  /** Übergaben nach diesem Fahrzeug gefiltert. */
  fahrzeugId?: string
}

/** `uebergaben`, `uebergaben:fahrzeug:<id>`, `meldungen`, `inventuren`, `termine`;
 *  alles andere öffnet die Übergaben. */
export function parseVorgangSprung(ziel: string): ImVorgangSprung {
  if ((VORGANG_REITER as readonly string[]).includes(ziel)) return { reiter: ziel as VorgangReiter }
  if (ziel.startsWith('uebergaben:fahrzeug:')) {
    const id = ziel.slice('uebergaben:fahrzeug:'.length).trim()
    if (id) return { reiter: 'uebergaben', fahrzeugId: id }
  }
  return { reiter: 'uebergaben' }
}

// ─── Alte Ziele (vor Phase 5) ───────────────────────────────

/** `materials` mit `indirect[:<rest>]` (offene Tabs, alte Links) auf die neuen Ziele
 *  umleiten; null, wenn es kein altes Ziel ist. */
export function imUmleitung(detail: string): { screen: 'materials' | 'indirect-materials'; detail: string } | null {
  if (detail !== 'indirect' && !detail.startsWith('indirect:')) return null
  const rest = detail.slice('indirect:'.length)
  if ((VORGANG_REITER as readonly string[]).includes(rest)) return { screen: 'indirect-materials', detail: rest }
  const id = (praefix: string) => (rest.startsWith(praefix) ? rest.slice(praefix.length).trim() : '')
  if (rest === 'fahrzeuge') return { screen: 'materials', detail: 'fahrzeuge' }
  if (id('fahrzeug:')) return { screen: 'materials', detail: `fahrzeuge:${id('fahrzeug:')}` }
  if (id('person:')) return { screen: 'materials', detail: `werkzeug:person:${id('person:')}` }
  return { screen: 'materials', detail: 'werkzeug' }
}
