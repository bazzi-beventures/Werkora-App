import { useState } from 'react'
import { aufraeumen, type DatenleichenGruppe, type Ergebnis } from '../../api/datenpflege'
import { ConfirmDialog } from '../components/ConfirmDialog'
import type { AdminScreen } from '../useAdminNav'
import { MAX_FAELLE, auswahlFaelle, fallKey, fallZiel } from './datenpflegeLogik'
import { ErgebnisMeldung } from './Rueckgaengig'
import { pflegeNeuLaden } from './useDatenpflege'

/**
 * Datenleichen auswählen und aufräumen — docs/specs/assistent-datenpflege.md §5/§7.
 * Je Gruppe eine Aktion (abschliessen, archivieren …), höchstens 20 Fälle auf einmal.
 * Fälle ohne Aktion (z.B. Kunde ohne Kontaktdaten) sind nur ein Hinweis mit Sprung.
 */

interface Props {
  gruppen: DatenleichenGruppe[]
  aktionLabel: Record<string, string>
  onNav: (screen: AdminScreen, id?: string) => void
}

export default function Datenleichen({ gruppen, aktionLabel, onNav }: Props) {
  const [gewaehlt, setGewaehlt] = useState<Set<string>>(new Set())
  const [aktion, setAktion] = useState<Record<string, string>>({})
  const [fragt, setFragt] = useState(false)
  const [busy, setBusy] = useState(false)
  const [fehler, setFehler] = useState<string | null>(null)
  const [ergebnis, setErgebnis] = useState<Ergebnis | null>(null)
  const [erledigt, setErledigt] = useState<Set<string>>(new Set())
  const faelle = auswahlFaelle(gruppen, gewaehlt, aktion)
  const voll = faelle.length >= MAX_FAELLE

  function umschalten(key: string) {
    setGewaehlt(alt => {
      const neu = new Set(alt)
      if (neu.has(key)) neu.delete(key)
      else if (neu.size < MAX_FAELLE) neu.add(key)
      return neu
    })
  }

  async function los() {
    setBusy(true)
    setFehler(null)
    try {
      const e = await aufraeumen(faelle)
      setErgebnis(e)
      setErledigt(alt => new Set([...alt, ...gewaehlt]))
      setGewaehlt(new Set())
      setFragt(false)
      void pflegeNeuLaden()
    } catch (ex) {
      setFehler(ex instanceof Error && ex.message ? ex.message : 'Aufräumen ging nicht.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="dp-leichen">
      {gruppen.map(g => {
        const aktionen = g.faelle[0]?.aktionen ?? []
        return (
          <section key={g.code} className="dp-gruppe">
            <div className="dp-gruppe-kopf">
              <strong>{g.titel}</strong> <span className="as-muted">({g.anzahl})</span>
              {aktionen.length > 1 && (
                <select className="admin-form-input dp-aktion" aria-label={`Aktion für ${g.titel}`}
                        value={aktion[g.code] ?? aktionen[0]} onChange={e => setAktion(a => ({ ...a, [g.code]: e.target.value }))}>
                  {aktionen.map(a => <option key={a} value={a}>{aktionLabel[a] ?? a}</option>)}
                </select>
              )}
              {aktionen.length === 1 && <span className="as-muted">→ {aktionLabel[aktionen[0]] ?? aktionen[0]}</span>}
            </div>
            <ul className="dp-faelle">
              {g.faelle.map(f => {
                const key = fallKey(f)
                const ziel = fallZiel(f)
                const weg = erledigt.has(key)
                return (
                  <li key={key} className={weg ? 'dp-weg' : undefined}>
                    {f.aktionen.length > 0 && (
                      <input type="checkbox" aria-label={`${f.titel} auswählen`} checked={gewaehlt.has(key)}
                             disabled={weg || (voll && !gewaehlt.has(key))} onChange={() => umschalten(key)} />
                    )}
                    <div className="dp-eintrag">
                      <button type="button" className="as-link" onClick={() => onNav(ziel.screen, ziel.id)}>{f.titel}</button>
                      <div className="as-muted">{weg ? 'erledigt' : f.grund}</div>
                    </div>
                  </li>
                )
              })}
            </ul>
            {g.anzahl > g.faelle.length && (
              <div className="as-muted">… und {g.anzahl - g.faelle.length} weitere — nach dem Aufräumen erscheinen die nächsten.</div>
            )}
          </section>
        )
      })}
      <div className="as-aktionen">
        <button type="button" className="admin-btn admin-btn-primary admin-btn-sm" disabled={faelle.length === 0}
                onClick={() => setFragt(true)}>
          {faelle.length === 0 ? 'Fälle auswählen' : `${faelle.length} aufräumen…`}
        </button>
        {voll && <span className="as-muted">Höchstens {MAX_FAELLE} auf einmal.</span>}
      </div>
      {ergebnis && <ErgebnisMeldung key={ergebnis.journal_id ?? ergebnis.text} text={ergebnis.text} journalId={ergebnis.journal_id} />}
      {fragt && (
        <ConfirmDialog title="Aufräumen" warning={fehler} confirmLabel="Aufräumen" busy={busy} busyLabel="Räumt auf…"
                       message={`${faelle.length} ${faelle.length === 1 ? 'Fall wird' : 'Fälle werden'} geändert. `
                         + 'Gelöscht wird nichts; im Protokoll lässt sich das 90 Tage lang rückgängig machen.'}
                       onConfirm={() => void los()} onCancel={() => { setFragt(false); setFehler(null) }} />
      )}
    </div>
  )
}
