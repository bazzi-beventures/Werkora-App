// Einen offenen Vorgang in der App bestätigen (docs/specs/indirect-materials.md §7, Weg «In
// der App»): eingefrorene Liste lesen, Satz lesen, unterschreiben. Erst damit bucht der
// Server und legt das Protokoll ab. Offline gesperrt, nicht abgelehnt.
import { useState } from 'react'
import { bestaetigeInDerApp, type MeinVorgang } from '../api/indirectMaterialsMein'
import { UnterschriftFeld } from '../shared/UnterschriftFeld'
import { datum, VORGANG_TEXT } from './meinModell'

const ERGEBNIS: Record<string, string> = { zurueck: 'zurück', fehlt: 'fehlt', defekt: 'defekt' }

export function VorgangBestaetigen({ vorgang, online, onFertig }: {
  vorgang: MeinVorgang
  online: boolean
  onFertig: () => void
}) {
  const [unterschrift, setUnterschrift] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [fehler, setFehler] = useState('')

  async function bestaetigen() {
    if (!unterschrift) return
    setBusy(true)
    setFehler('')
    try {
      await bestaetigeInDerApp(vorgang.id, unterschrift)
      onFertig()
    } catch (e) {
      setFehler(e instanceof Error ? e.message : 'Bestätigen fehlgeschlagen')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="mein-karte mein-karte-offen" aria-label={VORGANG_TEXT[vorgang.art]}>
      <div className="mein-karte-kopf">
        <strong>{VORGANG_TEXT[vorgang.art]}</strong>
        <span className="mein-leise">{datum(vorgang.created_at)}</span>
      </div>
      {vorgang.vehicle_name && <div className="mein-leise">Fahrzeug: {vorgang.vehicle_name}</div>}
      {vorgang.km_stand != null && <div className="mein-leise">Kilometerstand: {vorgang.km_stand}</div>}
      {vorgang.bemerkung && <div className="mein-leise">{vorgang.bemerkung}</div>}
      <ul className="mein-liste">
        {vorgang.positionen.map(p => (
          <li key={`${p.indirect_material_id}-${p.quelle}`} className="mein-zeile">
            <div>
              <div>{p.bezeichnung}</div>
              <div className="mein-leise">
                {[p.inventar_nr && `Nr. ${p.inventar_nr}`, p.fuehrung === 'menge' && `${p.menge} Stk.`,
                  p.ergebnis && ERGEBNIS[p.ergebnis]].filter(Boolean).join(' · ')}
              </div>
            </div>
          </li>
        ))}
      </ul>
      <p className="mein-satz">{vorgang.bestaetigung}</p>
      {online ? (
        <>
          <UnterschriftFeld onChange={setUnterschrift} />
          <button className="btn-primary" disabled={!unterschrift || busy} onClick={() => void bestaetigen()}>
            {busy ? 'Wird bestätigt…' : 'Bestätigen'}
          </button>
        </>
      ) : (
        <p className="mein-gesperrt">Unterschreiben geht nur mit Verbindung.</p>
      )}
      {fehler && <p className="mein-fehler" role="alert">{fehler}</p>}
    </section>
  )
}
