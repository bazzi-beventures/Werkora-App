// Datums- und Zeit-Anzeige der Projekt-Ansicht der Monteur-App sowie die Gruppierung
// der Kacheln nach Einsatztag. Rein und ohne React — aus ProjekteScreen.tsx gezogen
// (tech-schulden-2026-12.md §6 Charge U Punkt 3), damit die Regeln einzeln testbar sind.
import { fmtTag } from '../../admin/utils/format'
import { sortProjectsNewestFirst, type SortableProject } from './sortProjects'

function formatTime(t: string | null): string {
  if (!t) return ''
  return t.slice(0, 5)
}

export function formatTimeRange(p: { start_date?: string | null; end_date?: string | null; start_time: string | null; end_time: string | null }): string {
  const s = formatTime(p.start_time)
  const e = formatTime(p.end_time)  // mehrtägig: Start am ersten, Ende am letzten Tag (WW-92)
  if (s && e) return p.start_date && p.end_date && p.end_date > p.start_date ? `ab ${s} · bis ${e}` : `${s}–${e}`
  return s || e
}

export function formatDateRange(p: { start_date: string | null; end_date: string | null }): string {
  if (!p.start_date) return ''
  if (!p.end_date || p.end_date === p.start_date) return fmtTag(p.start_date)
  return `${fmtTag(p.start_date)} – ${fmtTag(p.end_date)}`
}

/** Schlüssel der Gruppe «Ohne Termin». */
export const OHNE_TERMIN = '__none__'

/**
 * Kacheln nach Einsatztag gruppiert. Neuester Tag zuerst: der aktuelle Auftrag steht
 * oben, Altes rutscht nach unten. «Ohne Termin» bleibt in beiden Richtungen am Ende.
 * Innerhalb des Tages weiterhin nach Startzeit aufsteigend — der Monteur arbeitet
 * einen Tag von oben nach unten ab (sortProjectsNewestFirst).
 */
export function gruppiereNachTag<P extends SortableProject>(projekte: P[]): (readonly [string, P[]])[] {
  const groupMap = new Map<string, P[]>()
  projekte.forEach(p => {
    const key = p.start_date || OHNE_TERMIN
    const arr = groupMap.get(key) ?? []
    arr.push(p)
    groupMap.set(key, arr)
  })
  return Array.from(groupMap.entries())
    .sort(([a], [b]) => {
      if (a === OHNE_TERMIN) return 1
      if (b === OHNE_TERMIN) return -1
      return b.localeCompare(a)
    })
    .map(([dateKey, groupProjects]) => [dateKey, sortProjectsNewestFirst(groupProjects)] as const)
}

/**
 * Wie oft kommt jeder Name vor? Namen dürfen sich doppeln (zwei Liegenschaften
 * desselben Kunden heissen gleich). Dann — und nur dann — trägt die Kachel zusätzlich
 * die Projektnummer.
 */
export function namensZaehler(projekte: { name: string }[]): Map<string, number> {
  const nameCount = new Map<string, number>()
  projekte.forEach(p => nameCount.set(p.name, (nameCount.get(p.name) ?? 0) + 1))
  return nameCount
}
