// Karte «Meine Meldungen» unter «Mein Fahrzeug» (docs/specs/indirect-materials.md §14.5):
// je Meldung die Schritte Gemeldet → In Arbeit → Erledigt, der Satz dazu und die Nachricht
// des Büros. Solange gemeldet: «Ändern» und «Zurückziehen» (offline gesperrt). Erledigtes
// und Zurückgezogenes liefert der Server noch 30 Tage zum Nachlesen.
import { useState } from 'react'
import { zieheMeldungZurueck, type MeineMeldung } from '../api/indirectMaterialsMein'
import {
  MELDUNG_ART, SCHRITTE, aenderbar, bueroNachricht, datum, schrittIndex, schrittSatz,
} from './meinModell'

function Schritte({ m }: { m: MeineMeldung }) {
  if (m.status === 'zurueckgezogen') return null
  const jetzt = schrittIndex(m.status)
  return (
    <ol className="mein-schritte" aria-label="Stand">
      {SCHRITTE.map((s, i) => (
        <li key={s.status} className={i < jetzt ? 'mein-schritt-durch' : i === jetzt ? 'mein-schritt-jetzt' : ''}
          aria-current={i === jetzt ? 'step' : undefined}>
          {s.label}
        </li>
      ))}
    </ol>
  )
}

export function MeineMeldungen({ meldungen, online, onAendern, onFertig }: {
  meldungen: MeineMeldung[]
  online: boolean
  onAendern: (m: MeineMeldung) => void
  /** Nach dem Zurückziehen, mit dem Satz für den Hinweis. */
  onFertig: (text: string) => void
}) {
  const [zurueck, setZurueck] = useState<MeineMeldung | null>(null)
  const [grund, setGrund] = useState('')
  const [busy, setBusy] = useState(false)
  const [fehler, setFehler] = useState('')
  if (meldungen.length === 0) return null

  async function zurueckziehen() {
    if (!zurueck) return
    setBusy(true)
    setFehler('')
    try {
      await zieheMeldungZurueck(zurueck.id, grund)
      setZurueck(null)
      setGrund('')
      onFertig('Zurückgezogen. Das Büro sieht die Meldung als zurückgezogen.')
    } catch (e) {
      setFehler(e instanceof Error ? e.message : 'Zurückziehen fehlgeschlagen')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="mein-karte" aria-label="Meine Meldungen">
      <h4 className="mein-titel">Meine Meldungen</h4>
      <ul className="mein-liste">
        {meldungen.map(m => {
          const nachricht = bueroNachricht(m)
          return (
            <li key={m.id} id={`meldung-${m.id}`} className="mein-zeile mein-meldung">
              <div className="mein-zeile-text">
                <div><strong>{MELDUNG_ART[m.art]}</strong>: {m.bezeichnung}</div>
                <div className="mein-leise">{datum(m.created_at)}{m.text ? ` · ${m.text}` : ''}</div>
                <Schritte m={m} />
                <div className="mein-leise">{schrittSatz(m)}</div>
                {nachricht && <div className="mein-nachricht">Büro: {nachricht}</div>}
              </div>
              {aenderbar(m) && (
                <div className="mein-knoepfe">
                  <button className="mein-melden" disabled={!online} onClick={() => onAendern(m)}
                    title={online ? undefined : 'Ändern geht nur mit Verbindung'}>Ändern</button>
                  <button className="mein-melden" disabled={!online} onClick={() => { setZurueck(m); setFehler('') }}
                    title={online ? undefined : 'Zurückziehen geht nur mit Verbindung'}>Zurückziehen</button>
                </div>
              )}
            </li>
          )
        })}
      </ul>
      {zurueck && (
        <div className="mein-dialog-hinter" role="dialog" aria-modal="true" aria-label="Meldung zurückziehen">
          <div className="mein-dialog">
            <h3>Meldung zurückziehen?</h3>
            <div className="mein-leise">{MELDUNG_ART[zurueck.art]}: {zurueck.bezeichnung}</div>
            <label className="mein-feld">
              Grund (freiwillig)
              <textarea rows={2} maxLength={500} value={grund} placeholder="z.B. war doch nicht defekt"
                onChange={e => setGrund(e.target.value)} />
            </label>
            {fehler && <p className="mein-fehler" role="alert">{fehler}</p>}
            <div className="mein-dialog-knoepfe">
              <button className="btn-secondary" disabled={busy} onClick={() => setZurueck(null)}>Abbrechen</button>
              <button className="btn-primary" disabled={busy} onClick={() => void zurueckziehen()}>
                {busy ? 'Wird gesendet…' : 'Zurückziehen'}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  )
}
