// Einen offenen Vorgang in der App bestätigen (docs/specs/indirect-materials.md §7, §14.4):
// die Liste Zeile für Zeile annehmen (Fahrzeug zuerst), bei «Mangel» / «Stimmt nicht» mit
// Text, dann einmal unterschreiben. Erst damit bucht der Server, legt das Protokoll ab und
// macht aus jeder bemängelten Zeile eine Meldung. Offline gesperrt, nicht abgelehnt.
import { useState } from 'react'
import { bestaetigeInDerApp, type MeinVorgang } from '../api/indirectMaterialsMein'
import { UnterschriftFeld } from '../shared/UnterschriftFeld'
import {
  FAHRZEUG, alleOk, alleText, anfrage, bestaetigungssatz, mangelFrage, mitFahrzeug, offeneZeilen, optionen,
  vollstaendig, zeilenSchluessel, type AnnahmeZeile, type Antworten,
} from './annahmeModell'
import { datum, VORGANG_TEXT } from './meinModell'

const ERGEBNIS: Record<string, string> = { zurueck: 'zurück', fehlt: 'fehlt', defekt: 'defekt' }

function AnnahmeZeileWahl({ titel, unter, art, fahrzeug, wert, onWert }: {
  titel: string
  unter?: string
  art: MeinVorgang['art']
  fahrzeug: boolean
  wert: AnnahmeZeile | undefined
  onWert: (z: AnnahmeZeile) => void
}) {
  return (
    <li className="mein-zeile mein-annahme">
      <div className="mein-zeile-text">
        <div>{titel}</div>
        {unter && <div className="mein-leise">{unter}</div>}
      </div>
      <div className="mein-wahl" role="group" aria-label={`Antwort zu ${titel}`}>
        {optionen(art, fahrzeug).map(o => (
          <button key={o.wert} type="button" className={wert?.annahme === o.wert ? 'mein-wahl-an' : ''}
            aria-pressed={wert?.annahme === o.wert}
            onClick={() => onWert({ annahme: o.wert, text: o.wert === 'mangel' ? wert?.text ?? null : null })}>
            {o.label}
          </button>
        ))}
      </div>
      {wert?.annahme === 'mangel' && (
        <label className="mein-feld">
          {mangelFrage(art)}
          <textarea rows={2} maxLength={2000} value={wert.text ?? ''}
            onChange={e => onWert({ annahme: 'mangel', text: e.target.value })} />
        </label>
      )}
    </li>
  )
}

export function VorgangBestaetigen({ vorgang: v, online, onFertig }: {
  vorgang: MeinVorgang
  online: boolean
  onFertig: () => void
}) {
  const [antworten, setAntworten] = useState<Antworten>({})
  const [unterschrift, setUnterschrift] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [fehler, setFehler] = useState('')
  const fertig = vollstaendig(v, antworten)
  const setze = (k: string) => (z: AnnahmeZeile) => setAntworten(a => ({ ...a, [k]: z }))

  async function bestaetigen() {
    if (!unterschrift || !fertig) return
    setBusy(true)
    setFehler('')
    try {
      const body = anfrage(v, antworten)
      await bestaetigeInDerApp(v.id, unterschrift, body.fahrzeug, body.positionen)
      onFertig()
    } catch (e) {
      setFehler(e instanceof Error ? e.message : 'Bestätigen fehlgeschlagen')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="mein-karte mein-karte-offen" aria-label={VORGANG_TEXT[v.art]}>
      <div className="mein-karte-kopf">
        <strong>{VORGANG_TEXT[v.art]}</strong>
        <span className="mein-leise">{datum(v.created_at)}</span>
      </div>
      {v.km_stand != null && <div className="mein-leise">Kilometerstand: {v.km_stand}</div>}
      {v.bemerkung && <div className="mein-leise">{v.bemerkung}</div>}
      <p className="mein-leise">
        {v.art === 'ruecknahme'
          ? 'Geh die Liste durch: stimmt, was das Büro erfasst hat?'
          : 'Geh die Liste durch: hast du alles erhalten, und ist es in Ordnung?'}
      </p>
      {online && (
        <button type="button" className="mein-melden" onClick={() => setAntworten(a => alleOk(v, a))}>{alleText(v.art)}</button>
      )}
      <ul className="mein-liste">
        {mitFahrzeug(v) && (
          <AnnahmeZeileWahl titel={`Fahrzeug: ${v.vehicle_name ?? ''}`} art={v.art} fahrzeug
            wert={antworten[FAHRZEUG]} onWert={setze(FAHRZEUG)} />
        )}
        {v.positionen.map(p => (
          <AnnahmeZeileWahl key={zeilenSchluessel(p)} titel={p.bezeichnung} art={v.art} fahrzeug={false}
            unter={[p.inventar_nr && `Nr. ${p.inventar_nr}`, p.fuehrung === 'menge' && `${p.menge} Stk.`,
              p.ergebnis && `Büro: ${ERGEBNIS[p.ergebnis]}`].filter(Boolean).join(' · ')}
            wert={antworten[zeilenSchluessel(p)]} onWert={setze(zeilenSchluessel(p))} />
        ))}
      </ul>
      <p className="mein-satz">{bestaetigungssatz(v, antworten)}</p>
      {!online ? (
        <p className="mein-gesperrt">Bestätigen geht nur mit Verbindung.</p>
      ) : !fertig ? (
        <p className="mein-gesperrt">
          Noch {offeneZeilen(v, antworten) === 1 ? 'eine Zeile' : `${offeneZeilen(v, antworten)} Zeilen`} ohne Antwort. Unterschreiben geht, sobald alle beantwortet sind.
        </p>
      ) : (
        <>
          <UnterschriftFeld onChange={setUnterschrift} />
          <button className="btn-primary" disabled={!unterschrift || busy} onClick={() => void bestaetigen()}>
            {busy ? 'Wird bestätigt…' : 'Bestätigen'}
          </button>
        </>
      )}
      {fehler && <p className="mein-fehler" role="alert">{fehler}</p>}
    </section>
  )
}
