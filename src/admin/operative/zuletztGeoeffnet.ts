// «Zuletzt geöffnet» — die letzten Projekte, die dieses Konto im Admin geöffnet
// hat, mit Zeitpunkt (Wunsch Luca, 2026-12-07: «die letzten 30 Projekte mit Datum»).
//
// Bewusst NUR im Browser (localStorage, pro Konto) und nicht aus dem
// `access_log`: das Zugriffsprotokoll ist eine Kontrolle für die Geschäftsleitung
// (docs/specs/zugriffsprotokoll.md), keine persönliche Merkliste. Diese Liste
// sieht niemand ausser dem Konto selbst, auf diesem Gerät.
//
// Die Regeln sind reine Funktionen, damit sie ohne React testbar sind.

import type { Project } from '../../api/admin/projects'
import { projectCustomerName } from '../utils/project'

const KEY_PREFIX = 'zuletzt-projekte:'
/** So viele Projekte merkt sich die Liste — die ältesten fallen heraus. */
export const ZULETZT_MAX = 30

export interface ZuletztEintrag {
  id: string
  name: string
  nummer: string | null
  kunde: string | null
  /** Zeitpunkt des letzten Öffnens, ISO-UTC. */
  at: string
}

function storageKey(userId: string): string {
  return `${KEY_PREFIX}${userId}`
}

/** Eintrag aus einer Projektzeile. Name und Kunde werden mitgemerkt, damit die
 *  Liste ohne Abfrage gezeichnet werden kann. */
export function eintragAus(p: Project, now: Date = new Date()): ZuletztEintrag {
  return {
    id: p.id,
    name: p.name,
    nummer: p.project_id_text ?? null,
    kunde: projectCustomerName(p) || null,
    at: now.toISOString(),
  }
}

/** Neue Liste nach dem Öffnen: das Projekt steht vorne (ein früherer Eintrag
 *  desselben Projekts verschwindet), gedeckelt auf `max`. */
export function merke(
  liste: readonly ZuletztEintrag[],
  eintrag: ZuletztEintrag,
  max: number = ZULETZT_MAX,
): ZuletztEintrag[] {
  return [eintrag, ...liste.filter(e => e.id !== eintrag.id)].slice(0, max)
}

function istEintrag(x: unknown): x is ZuletztEintrag {
  if (!x || typeof x !== 'object') return false
  const e = x as Record<string, unknown>
  return typeof e.id === 'string' && typeof e.name === 'string' && typeof e.at === 'string'
}

export function leseZuletzt(userId: string | null): ZuletztEintrag[] {
  if (!userId) return []
  try {
    const raw = localStorage.getItem(storageKey(userId))
    if (!raw) return []
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed.filter(istEintrag).slice(0, ZULETZT_MAX)
  } catch {
    // Kaputter Wert oder gesperrter Speicher (privates Fenster): leer.
    return []
  }
}

export function schreibeZuletzt(userId: string, liste: readonly ZuletztEintrag[]): void {
  try {
    localStorage.setItem(storageKey(userId), JSON.stringify(liste))
  } catch {
    // Ohne Speicher gilt die Liste nur bis zum Neuladen — kein Fehler wert.
  }
}

function lokalerTag(d: Date): string {
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`
}

/** «heute, 16:28» / «gestern, 09:10» / «05.12.2026, 14:02». */
export function zeitpunktText(iso: string, now: Date = new Date()): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const zeit = d.toLocaleTimeString('de-CH', { hour: '2-digit', minute: '2-digit' })
  if (lokalerTag(d) === lokalerTag(now)) return `heute, ${zeit}`
  const gestern = new Date(now)
  gestern.setDate(now.getDate() - 1)
  if (lokalerTag(d) === lokalerTag(gestern)) return `gestern, ${zeit}`
  const datum = d.toLocaleDateString('de-CH', { day: '2-digit', month: '2-digit', year: 'numeric' })
  return `${datum}, ${zeit}`
}
