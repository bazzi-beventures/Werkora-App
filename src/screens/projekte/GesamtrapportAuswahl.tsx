import type { ProjectReport } from '../../api/chat'
import { fmtTag } from '../../admin/utils/format'
import type { RapportAktionen } from './useRapportAktionen'

// Bündeln-Dialog der Rapport-Karte (docs/specs/teilrapport.md §6.2) — aus
// ProjekteScreen.tsx gezogen (tech-schulden-2026-12.md §6 Charge U Punkt 3).
//
// Gesamtrapport erstellen: sichtbar, sobald es etwas zu bündeln GIBT — ein laufender
// Teilrapport, oder mindestens zwei Einsätze, die noch auf eine Unterschrift warten.
// Der zweite Fall ist der häufige: zwei gewöhnliche Rapporte derselben Baustelle, weil
// beim ersten noch niemand wusste, dass es eine Serie wird. Bei EINEM gewöhnlichen
// Rapport bleibt der Knopf weg — ein Bündel aus einem Einsatz ist eine Unterschrift
// auf Umwegen, dafür gibt es «Unterschrift» direkt.
//
// Vorausgewählt sind alle — der Normalfall ist «die ganze Woche», und Abwählen ist ein
// Klick. Auch die Einsätze der Kollegen stehen zur Wahl: wer am Freitag beim Kunden
// ist, holt die Unterschrift für alle (docs/specs/teilrapport.md §3.8).

interface Props {
  bundleable: ProjectReport[]
  /** Knopf überhaupt zeigen (Feature an, Dialog zu, etwas zu bündeln). */
  knopfZeigen: boolean
  aktionen: Pick<RapportAktionen,
    'aggregateSelection' | 'setAggregateSelection' | 'aggregating' | 'aggregateError'
    | 'setAggregateError' | 'aggregate'>
}

export function GesamtrapportAuswahl({ bundleable, knopfZeigen, aktionen }: Props) {
  const { aggregateSelection, setAggregateSelection, aggregating, aggregateError } = aktionen
  return (
    <>
      {knopfZeigen && (
        <button
          type="button"
          onClick={() => setAggregateSelection(bundleable.map(r => r.id))}
          style={{
            width: '100%', padding: '10px 12px', marginBottom: 4,
            borderRadius: 'var(--radius-md)', border: '1px solid var(--accent)',
            background: 'transparent', color: 'var(--accent)',
            fontSize: 14, fontWeight: 600, cursor: 'pointer',
          }}
        >
          📋 Gesamtrapport erstellen ({bundleable.length} Einsätze)
        </button>
      )}

      {aggregateSelection !== null && (
        <div style={{
          padding: 12, marginBottom: 8, borderRadius: 'var(--radius-md)',
          border: '1px solid var(--accent)', background: 'var(--surface, transparent)',
        }}>
          <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 8 }}>
            Welche Einsätze soll der Kunde unterschreiben?
          </div>
          {bundleable.map(p => {
            const checked = aggregateSelection.includes(p.id)
            return (
              <label key={p.id} style={{
                display: 'flex', alignItems: 'flex-start', gap: 10,
                padding: '6px 0', cursor: 'pointer',
              }}>
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => setAggregateSelection(prev => (prev ?? []).includes(p.id)
                    ? (prev ?? []).filter(id => id !== p.id)
                    : [...(prev ?? []), p.id])}
                  style={{ width: 18, height: 18, flex: 'none', marginTop: 2 }}
                />
                <span style={{ minWidth: 0 }}>
                  <span style={{ fontSize: 14, fontWeight: 600 }}>{fmtTag(p.report_date)}</span>
                  <span style={{ fontSize: 12, color: 'var(--text-muted, #71717a)', marginLeft: 8 }}>
                    {p.is_own ? 'von dir' : (p.created_by || 'Kollege')}
                  </span>
                  {p.description && (
                    <span style={{
                      display: 'block', fontSize: 13,
                      color: 'var(--text-muted, #71717a)', whiteSpace: 'pre-wrap',
                    }}>
                      {p.description}
                    </span>
                  )}
                </span>
              </label>
            )
          })}
          {aggregateError && (
            <div style={{ fontSize: 13, color: '#e53e3e', marginTop: 8 }}>{aggregateError}</div>
          )}
          <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
            <button
              type="button"
              onClick={() => void aktionen.aggregate()}
              disabled={aggregating || aggregateSelection.length === 0}
              style={{
                flex: 1, minHeight: 44, borderRadius: 'var(--radius-md)', border: 'none',
                background: aggregateSelection.length === 0
                  ? 'var(--surface-2, #d4d4d8)' : 'var(--accent)',
                color: aggregateSelection.length === 0 ? 'var(--text-muted, #71717a)' : '#fff',
                fontSize: 14, fontWeight: 600,
                cursor: aggregating || aggregateSelection.length === 0 ? 'default' : 'pointer',
              }}
            >
              {aggregating ? 'Wird erstellt…' : '✍️ Unterschrift holen'}
            </button>
            <button
              type="button"
              onClick={() => { setAggregateSelection(null); aktionen.setAggregateError(null) }}
              disabled={aggregating}
              style={{
                flex: 'none', minHeight: 44, padding: '0 14px', borderRadius: 'var(--radius-md)',
                border: '1px solid var(--border, #e5e7eb)', background: 'transparent',
                color: 'var(--text-muted, #71717a)', fontSize: 14, fontWeight: 600,
                cursor: aggregating ? 'default' : 'pointer',
              }}
            >
              Abbrechen
            </button>
          </div>
        </div>
      )}
    </>
  )
}
