import { useState } from 'react'
import { nichtDieselben, type Art, type DublettenGruppe as Gruppe, type Ergebnis } from '../../api/datenpflege'
import type { AdminScreen } from '../useAdminNav'
import { datumKurz } from './assistentLogik'
import { zaehlerText } from './datenpflegeLogik'
import { ErgebnisMeldung } from './Rueckgaengig'
import { pflegeNeuLaden } from './useDatenpflege'
import ZusammenfuehrenDialog from './ZusammenfuehrenDialog'

/**
 * Eine Gruppe vermutlicher Dubletten — docs/specs/assistent-datenpflege.md §3/§4.
 * Wer bleibt (beim Projekt: das Hauptprojekt), wählt der Mensch; vorgeschlagen ist der
 * erste Eintrag. Jeder andere wird einzeln hineingeführt, mit Vorschau und Rückgängig.
 */

interface Props {
  art: Art
  gruppe: Pick<Gruppe, 'signale' | 'unsicher' | 'eintraege'>
  onNav: (screen: AdminScreen, id?: string) => void
}

export default function DublettenGruppe({ art, gruppe, onNav }: Props) {
  const [bleibt, setBleibt] = useState(gruppe.eintraege[0]?.id ?? '')
  const [geht, setGeht] = useState<string | null>(null)
  const [erledigt, setErledigt] = useState<Set<string>>(new Set())
  const [ergebnisse, setErgebnisse] = useState<Ergebnis[]>([])
  const [getrennt, setGetrennt] = useState(false)
  const [fehler, setFehler] = useState<string | null>(null)
  const offen = gruppe.eintraege.filter(e => !erledigt.has(e.id))
  const haupt = art === 'projekt' ? 'Hauptprojekt' : 'Bleibt'

  async function trennen() {
    setFehler(null)
    try {
      await nichtDieselben(art, offen.map(e => e.id))
      setGetrennt(true)
      void pflegeNeuLaden()
    } catch (e) {
      setFehler(e instanceof Error && e.message ? e.message : 'Nicht gespeichert.')
    }
  }

  function fertig(e: Ergebnis) {
    if (geht) setErledigt(s => new Set(s).add(geht))
    setErgebnisse(alt => [...alt, e])
    setGeht(null)
  }

  if (getrennt) return <div className="dp-gruppe as-muted">Gemerkt: das sind verschiedene {art === 'projekt' ? 'Projekte' : 'Kunden'}.</div>

  return (
    <div className="dp-gruppe">
      {gruppe.signale.length > 0 && <div className="as-muted">Gleich: {gruppe.signale.join(', ')}</div>}
      {gruppe.unsicher.length > 0 && <div className="as-hinweis">Unterschiedlich: {gruppe.unsicher.join(', ')}</div>}
      <ul className="dp-eintraege">
        {gruppe.eintraege.map(e => {
          const weg = erledigt.has(e.id)
          return (
            <li key={e.id} className={weg ? 'dp-weg' : undefined}>
              <label className="dp-bleibt">
                <input type="radio" name={`dp-bleibt-${gruppe.eintraege[0]?.id}`} checked={bleibt === e.id} disabled={weg}
                       onChange={() => setBleibt(e.id)} />
                <span>{haupt}</span>
              </label>
              <div className="dp-eintrag">
                <button type="button" className="as-link" onClick={() => onNav(art === 'projekt' ? 'projects' : 'customers', e.id)}>
                  {e.titel}
                </button>
                {e.bexio && <span className="dp-marke">bexio</span>}
                <div className="as-muted">{[e.zeile, zaehlerText(e.zaehler)].filter(Boolean).join(' · ')}</div>
                <div className="as-muted">
                  {e.angelegt && `angelegt ${datumKurz(e.angelegt)}`}
                  {e.letzte_bewegung && ` · zuletzt ${datumKurz(e.letzte_bewegung)}`}
                </div>
              </div>
              {weg
                ? <span className="as-muted">zusammengeführt</span>
                : bleibt !== e.id && (
                  <button type="button" className="admin-btn admin-btn-secondary admin-btn-sm" onClick={() => setGeht(e.id)}>
                    {art === 'projekt' ? 'Ins Hauptprojekt…' : 'Zusammenführen…'}
                  </button>
                )}
            </li>
          )
        })}
      </ul>
      {ergebnisse.map(r => <ErgebnisMeldung key={r.journal_id ?? r.text} text={r.text} journalId={r.journal_id} />)}
      {offen.length >= 2 && (
        <div className="as-aktionen">
          <button type="button" className="as-link" onClick={() => void trennen()}>Sind nicht dieselben</button>
        </div>
      )}
      {fehler && <div className="as-hinweis" role="alert">{fehler}</div>}
      {geht && (
        <ZusammenfuehrenDialog art={art} bleibt={bleibt} geht={geht} onAbbrechen={() => setGeht(null)} onFertig={fertig} />
      )}
    </div>
  )
}
