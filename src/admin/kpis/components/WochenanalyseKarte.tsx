import type { KpiBriefing, KpiReiter } from '../../../api/admin/kpiAssistent'
import { betoneZahlen, kennzahlKacheln, saetze, type Kachel } from '../wochenanalyse'
import './wochenanalyse.css'

// Die Wochenanalyse im Reiter «Assistent» (docs/specs/kennzahlen-assistent.md
// §3.2). Seit 2026-12-07 zum Überfliegen gebaut statt als Fliesstext: oben die
// Bewegungen seit der Vorwoche als Kacheln (gerechnet, nicht vom Modell), dann
// das Gesamtbild Satz für Satz, dann die Punkte mit Handlungsbedarf als Karten.

// Reiter, die es nicht mehr gibt («Übersicht», 2026-12-07): der Knopf führte
// ins Leere. Gespeicherte Wochen und Chat-Verläufe verlinken sie noch.
const OHNE_REITER: ReadonlySet<string> = new Set(['uebersicht'])

export function ReiterKnopf({ reiter, onOpen }: { reiter: KpiReiter; onOpen: (r: KpiReiter) => void }) {
  if (OHNE_REITER.has(reiter.id)) return null
  return (
    <button type="button" className="kpi-assistent-reiter" onClick={() => onOpen(reiter)}>
      {reiter.label} →
    </button>
  )
}

function MitZahlen({ text }: { text: string }) {
  return (
    <>
      {betoneZahlen(text).map((t, i) => (t.betont ? <strong key={i}>{t.text}</strong> : <span key={i}>{t.text}</span>))}
    </>
  )
}

function Kacheln({ kacheln }: { kacheln: Kachel[] }) {
  return (
    <div className="wa-kacheln" data-testid="wa-kacheln">
      {kacheln.map(k => (
        <div key={k.label} className="wa-kachel">
          <div className="wa-kachel-label">{k.label}</div>
          <div className="wa-kachel-wert">
            {k.wert}
            {k.zusatz && <span className="wa-kachel-zusatz">{k.zusatz}</span>}
          </div>
          <div className={`wa-kachel-diff ${k.tendenz}`} title="Veränderung seit Vorwoche">
            {k.differenz}
          </div>
        </div>
      ))}
    </div>
  )
}

interface Props {
  briefing: KpiBriefing
  onOpenReiter: (reiter: KpiReiter) => void
}

export default function WochenanalyseKarte({ briefing, onOpenReiter }: Props) {
  const analyse = briefing.analysis
  const kacheln = kennzahlKacheln(briefing.snapshot._vergleich?.werte)

  return (
    <div className="wa" data-testid="kpi-analyse">
      {briefing.status === 'laeuft' && <p>Die Analyse wird gerade erstellt …</p>}
      {briefing.status === 'ki_fehlgeschlagen' && (
        <p className="kpi-assistent-fehler">KI-Analyse momentan nicht verfügbar. Die Zahlen seit letzter Woche:</p>
      )}

      {kacheln.length > 0 && (
        <section>
          <h3>Seit letzter Woche</h3>
          <Kacheln kacheln={kacheln} />
        </section>
      )}

      {analyse && (
        <>
          <section>
            <h3>Gesamtbild</h3>
            <ul className="wa-saetze">
              {saetze(analyse.gesamtbild).map((s, i) => <li key={i}><MitZahlen text={s} /></li>)}
            </ul>
          </section>
          {/* Die Sätze des Modells zum Wochenvergleich nur, wenn es keine Kacheln
              gibt — sonst stünden dieselben Zahlen zweimal da. */}
          {kacheln.length === 0 && analyse.veraenderungen.length > 0 && (
            <section>
              <h3>Seit letzter Woche</h3>
              <ul className="wa-saetze">
                {analyse.veraenderungen.map((v, i) => <li key={i}><MitZahlen text={v} /></li>)}
              </ul>
            </section>
          )}
          {analyse.handlungsbedarf.length > 0 && (
            <section>
              <h3>Braucht Aufmerksamkeit</h3>
              <ol className="wa-punkte">
                {analyse.handlungsbedarf.map((p, i) => (
                  <li key={i} className="wa-punkt">
                    <span className="wa-punkt-nr" aria-hidden="true">{i + 1}</span>
                    <div className="wa-punkt-inhalt">
                      <strong className="wa-punkt-titel">{p.titel}</strong>
                      {p.text && <p className="wa-punkt-text"><MitZahlen text={p.text} /></p>}
                      {p.reiter && <ReiterKnopf reiter={p.reiter} onOpen={onOpenReiter} />}
                    </div>
                  </li>
                ))}
              </ol>
            </section>
          )}
        </>
      )}
    </div>
  )
}
