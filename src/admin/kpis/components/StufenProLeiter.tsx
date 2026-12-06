import { useMemo } from 'react'
import type { PipelineLeiterAgg } from '../pipelineAggregation'
import { pipelineStufen } from '../pipelineAggregation'
import { chfKurz } from '../chfKurz'
import './cashflowStufen.css'

// Die vier Cashflow-Stufen der Übersicht oben, je Projektleiter eine Zeile:
// ein Balken (Länge relativ zum grössten Total, damit Personen vergleichbar
// sind) und die vier Beträge. Gerechnet wird mit derselben pipelineStufen()
// wie die Kacheln — jede Zeile ist «die Übersicht, gefiltert auf diese Person».
// Die Liste zeigt immer alle Leiter (ohne Projektleiter-Filter), die gewählten
// sind hervorgehoben; ein Klick filtert die Seite wie in der Tabelle unten.

const STUFEN = [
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

interface Props {
  /** alle Leiter im Zeitraum, OHNE Projektleiter-Filter */
  perLeiter: PipelineLeiterAgg[]
  /** null = alle gewählt (nichts hervorheben) */
  auswahl: Set<string> | null
  onSelect: (projektleiter: string) => void
}

export default function StufenProLeiter({ perLeiter, auswahl, onSelect }: Props) {
  const zeilen = useMemo(() => leiterStufenZeilen(perLeiter), [perLeiter])
  if (zeilen.length === 0) return null
  const max = zeilen[0].total

  return (
    <section className="kpi-stufen-pl" aria-label="Cashflow-Stufen pro Projektleiter">
      <div className="kpi-stufen-pl-kopf">
        <span className="kpi-stufen-pl-titel">Pro Projektleiter</span>
        <span className="kpi-stufen-pl-legende">
          {STUFEN.map((x) => (
            <span key={x.key}><i style={{ background: x.color }} />{x.label}</span>
          ))}
        </span>
      </div>
      {zeilen.map((z) => {
        const aktiv = auswahl !== null && auswahl.has(z.projektleiter)
        return (
          <button
            key={z.projektleiter}
            type="button"
            className={`kpi-stufen-pl-zeile${aktiv ? ' aktiv' : ''}`}
            aria-pressed={aktiv}
            onClick={() => onSelect(z.projektleiter)}
            title="Klicken filtert die Seite auf diese Person, nochmal klicken hebt den Filter auf"
          >
            <span className="kpi-stufen-pl-name">{z.projektleiter}</span>
            <span className="kpi-stufen-pl-spur">
              <span className="kpi-stufen-pl-bar" style={{ width: `${(z.total / max) * 100}%` }}>
                {z.betraege.map((b, i) => b > 0 && (
                  <span key={STUFEN[i].key} style={{ flexGrow: b, background: STUFEN[i].color }}
                    title={`${STUFEN[i].label}: ${chfKurz(b)}`} />
                ))}
              </span>
            </span>
            {z.betraege.map((b, i) => (
              <span key={STUFEN[i].key} className="kpi-stufen-pl-wert" style={{ color: b > 0 ? STUFEN[i].color : undefined }}
                aria-label={`${STUFEN[i].label} ${chfKurz(b)}`}>
                {b > 0 ? chfKurz(b) : '–'}
              </span>
            ))}
          </button>
        )
      })}
    </section>
  )
}
