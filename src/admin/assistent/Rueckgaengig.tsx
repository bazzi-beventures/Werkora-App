import { useState } from 'react'
import { rueckgaengig, type JournalEintrag } from '../../api/datenpflege'
import { datumKurz } from './assistentLogik'
import { pflegeNeuLaden, useJournal } from './useDatenpflege'

/**
 * «Rückgängig» der Datenpflege — docs/specs/assistent-datenpflege.md §6. Zurückgesetzt
 * wird nur, was seither niemand geändert hat; der Rest bleibt und wird genannt.
 */

function fehlertext(e: unknown): string {
  return e instanceof Error && e.message ? e.message : 'Rückgängig ging nicht — bitte nochmals versuchen.'
}

/** Ergebnis einer Ausführung mit Knopf «Rückgängig» direkt darunter. */
export function ErgebnisMeldung({ text, journalId }: { text: string; journalId: string | null }) {
  const [busy, setBusy] = useState(false)
  const [zurueck, setZurueck] = useState<string | null>(null)
  const [fehler, setFehler] = useState<string | null>(null)

  async function los() {
    if (!journalId) return
    setBusy(true)
    setFehler(null)
    try {
      setZurueck((await rueckgaengig(journalId)).text)
      void pflegeNeuLaden()
    } catch (e) {
      setFehler(fehlertext(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="dp-ergebnis" role="status">
      <span>{zurueck ?? text}</span>
      {journalId && !zurueck && (
        <button type="button" className="admin-btn admin-btn-secondary admin-btn-sm" disabled={busy} onClick={() => void los()}>
          {busy ? 'Setzt zurück…' : 'Rückgängig'}
        </button>
      )}
      {fehler && <span className="as-hinweis" role="alert">{fehler}</span>}
    </div>
  )
}

function JournalZeile({ e }: { e: JournalEintrag }) {
  const [busy, setBusy] = useState(false)
  const [meldung, setMeldung] = useState<string | null>(null)

  async function los() {
    setBusy(true)
    setMeldung(null)
    try {
      setMeldung((await rueckgaengig(e.id)).text)
      void pflegeNeuLaden()
    } catch (ex) {
      setMeldung(fehlertext(ex))
    } finally {
      setBusy(false)
    }
  }

  return (
    <li className={e.zurueckgenommen_am ? 'dp-zurueck' : undefined}>
      <div>
        <div>{e.text}</div>
        <div className="as-muted">
          {datumKurz(e.created_at)} · {e.konto_name || 'unbekannt'}
          {e.zurueckgenommen_am && ` · zurückgenommen ${datumKurz(e.zurueckgenommen_am)}`}
        </div>
        {meldung && <div className="as-muted" role="status">{meldung}</div>}
      </div>
      {e.rueckgaengig_moeglich && (
        <button type="button" className="admin-btn admin-btn-secondary admin-btn-sm" disabled={busy} onClick={() => void los()}>
          {busy ? 'Setzt zurück…' : 'Rückgängig'}
        </button>
      )}
    </li>
  )
}

/** Was die Datenpflege geändert hat, jüngstes zuerst. */
export function JournalListe() {
  const q = useJournal()
  if (q.isPending) return <div className="as-muted">Lädt…</div>
  if (q.isError) return <div className="as-hinweis" role="alert">Das Protokoll konnte nicht geladen werden.</div>
  const { eintraege, frist_tage } = q.data
  return (
    <div className="dp-abschnitt">
      <p className="as-muted">
        Jede Änderung der Datenpflege lässt sich {frist_tage} Tage lang zurücknehmen — gelöscht wird nichts.
      </p>
      {eintraege.length === 0
        ? <div className="as-muted">Noch nichts geändert.</div>
        : <ul className="dp-journal">{eintraege.map(e => <JournalZeile key={e.id} e={e} />)}</ul>}
    </div>
  )
}
