/**
 * Gruppierung der Werkora News: Monat → Kalenderwoche → Ausgaben (Wunsch Luca,
 * 2026-12-09; docs/specs/werkora-news.md §7). Die Ausgaben kommen vom Server schon
 * neueste zuerst; die Reihenfolge bleibt, es wird nur aufgeteilt.
 *
 * Monat und KW hängen am Freigabedatum. Die KW ist die ISO-Woche (Montag bis
 * Sonntag, KW 1 = Woche mit dem ersten Donnerstag) — so, wie sie im Schweizer
 * Kalender steht. Eine Woche über einen Monatswechsel erscheint im Monat ihrer
 * Ausgabe, nicht zweimal.
 */
const MONATE = [
  'Januar', 'Februar', 'März', 'April', 'Mai', 'Juni',
  'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember',
]

/** ISO-Kalenderwoche eines ISO-Datums (YYYY-MM-DD). */
export function kalenderwoche(iso: string): number {
  const [j, m, t] = iso.split('-').map(Number)
  const d = new Date(Date.UTC(j, m - 1, t))
  const wochentag = d.getUTCDay() || 7 // Mo = 1 … So = 7
  d.setUTCDate(d.getUTCDate() + 4 - wochentag) // Donnerstag derselben Woche
  const jahresanfang = Date.UTC(d.getUTCFullYear(), 0, 1)
  return Math.ceil(((d.getTime() - jahresanfang) / 86_400_000 + 1) / 7)
}

export function monatText(iso: string): string {
  return `${MONATE[Number(iso.slice(5, 7)) - 1]} ${iso.slice(0, 4)}`
}

export interface Woche<T> { kw: number; ausgaben: T[] }
export interface Monat<T> { key: string; titel: string; wochen: Woche<T>[] }

export function gruppiere<T extends { freigegeben_am: string }>(ausgaben: readonly T[]): Monat<T>[] {
  const monate: Monat<T>[] = []
  for (const a of ausgaben) {
    const key = a.freigegeben_am.slice(0, 7)
    let monat: Monat<T> | undefined = monate[monate.length - 1]
    if (monat?.key !== key) {
      monat = { key, titel: monatText(a.freigegeben_am), wochen: [] }
      monate.push(monat)
    }
    const kw = kalenderwoche(a.freigegeben_am)
    let woche: Woche<T> | undefined = monat.wochen[monat.wochen.length - 1]
    if (woche?.kw !== kw) {
      woche = { kw, ausgaben: [] }
      monat.wochen.push(woche)
    }
    woche.ausgaben.push(a)
  }
  return monate
}
