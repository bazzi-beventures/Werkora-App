// Zoom, Query-Key und sichtbarer Zeitraum der Plantafel (Plantafel.tsx).

export type Zoom = 'monat' | 'quartal' | 'jahr'

export const PLANER_KEY = ['ferienplanung', 'planer'] as const

export function iso(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

/** Erster und letzter Tag des Zeitraums ab dem Monat von `anker`. */
export function zeitraum(anker: Date, zoom: Zoom): { von: string; bis: string } {
  const monate = zoom === 'monat' ? 1 : zoom === 'quartal' ? 3 : 12
  const start = new Date(anker.getFullYear(), anker.getMonth(), 1)
  const ende = new Date(anker.getFullYear(), anker.getMonth() + monate, 0)
  return { von: iso(start), bis: iso(ende) }
}
