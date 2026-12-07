import type { PipelineLeiterAgg } from '../pipelineAggregation'
import { pipelineStufen } from '../pipelineAggregation'

// Zeilen der Stufen je Projektleiter (StufenProLeiter.tsx) — rein.

export const STUFEN = [
  { key: 'beimKundenChf', label: 'Beim Kunden', color: 'var(--info)' },
  { key: 'auftragChf', label: 'Auftrag', color: 'var(--accent-purple)' },
  { key: 'fakturiertOffenChf', label: 'Fakturiert, offen', color: 'var(--warning)' },
  { key: 'bezahltChf', label: 'Bezahlt', color: 'var(--success)' },
] as const

export interface LeiterStufenZeile {
  projektleiter: string
  betraege: number[] // in der Reihenfolge von STUFEN
  total: number
}

/** Rein: Zeilen je Leiter, nach Total absteigend, Leiter ohne Betrag fallen weg. */
export function leiterStufenZeilen(perLeiter: PipelineLeiterAgg[]): LeiterStufenZeile[] {
  return perLeiter
    .map((l) => {
      const s = pipelineStufen([l])
      const betraege = STUFEN.map((x) => Math.max(0, s[x.key]))
      return { projektleiter: l.projektleiter, betraege, total: betraege.reduce((a, b) => a + b, 0) }
    })
    .filter((z) => z.total > 0)
    .sort((a, b) => b.total - a.total)
}
