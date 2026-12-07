// Zeitraum-Vorwahl der Kennzahlen-Tabs (Projekte, Pipeline).
//
// Stand bis 2026-12 in beiden Tabs als Kopie — und rechnete über
// `toISOString()`, also in UTC: «Letzter Monat» ergab in der Schweiz
// 31.10.–29.11. statt 1.–30.11. Hier in lokaler Zeit, einmal.
import { monthRangeISO, toDateStr } from '../utils/calendarHelpers'

export type DatePreset = 'all' | 'year' | '3months' | 'month' | 'custom'

export function presetFrom(p: DatePreset, now: Date = new Date()): string | null {
  if (p === 'year') return `${now.getFullYear()}-01-01`
  if (p === '3months') {
    const d = new Date(now); d.setMonth(d.getMonth() - 3)
    return toDateStr(d)
  }
  if (p === 'month') return monthRangeISO(now, -1)[0]
  return null
}

export function presetTo(p: DatePreset, now: Date = new Date()): string | null {
  if (p === 'month') return monthRangeISO(now, -1)[1]
  return null
}
