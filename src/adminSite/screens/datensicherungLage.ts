import type { DatensicherungBetrieb } from '../../api/serviceHealth'

/** Texthilfen der Datensicherungs-Karte im Service-Status (DatensicherungPanel). */

const STATUS: Record<string, string> = {
  ready: 'bereit', failed: 'fehlgeschlagen', cancelled: 'abgebrochen',
}

export const tag = (iso: string | null | undefined) => (iso ? iso.slice(0, 10) : '—')

function mb(bytes: number | null | undefined): string {
  return bytes ? `${(bytes / (1024 * 1024)).toFixed(1)} MB` : '—'
}

/** Kurztext des letzten Laufs: «bereit · 2026-12-15 · 12.3 MB · 3 fehlten». */
export function laufText(m: DatensicherungBetrieb): string {
  const l = m.letzter_lauf
  if (!l) return 'noch kein Lauf'
  const teile = [STATUS[l.status] ?? l.status, tag(l.created_at)]
  if (l.status === 'ready') teile.push(mb(l.total_bytes))
  if (l.duration_s) teile.push(`${Math.max(1, Math.round(l.duration_s / 60))} min`)
  if (l.missing_count) teile.push(`${l.missing_count} fehlten`)
  return teile.join(' · ')
}
