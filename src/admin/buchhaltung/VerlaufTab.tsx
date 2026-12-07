import { useEffect, useState } from 'react'
import type { HistorieEintrag } from '../../api/buchhaltung'
import type { ToastFn } from '../components/useToast'
import { fmtDate, fmtWaehrung } from '../utils/format'
import BelegKarte from './BelegKarte'
import { BEXIO_LABEL } from './buchhaltungLogik'
import { useBeleg, useHistorie, useKonten } from './useBuchhaltung'

/**
 * Reiter «Verlauf» — die gebuchten Belege, zuletzt gebuchte zuerst, mit Suche
 * (Lieferant, Belegnummer, Rechnungsnummer, Dateiname, Betrag). Der Chat zeigt
 * nur Offenes und eben Gebuchtes; hier findet man alles Ältere. Ein Klick klappt
 * die Karte samt Verlauf des Gesprächs auf (nur ansehen).
 */

/** Wartezeit nach dem letzten Tastendruck, bevor gesucht wird. */
export const SUCHE_MS = 300

export default function VerlaufTab({ showToast }: { showToast: ToastFn }) {
  const [eingabe, setEingabe] = useState('')
  const [q, setQ] = useState('')
  const [offen, setOffen] = useState<string | null>(null)
  useEffect(() => {
    const t = setTimeout(() => setQ(eingabe), SUCHE_MS)
    return () => clearTimeout(t)
  }, [eingabe])
  const { data, isError, isFetching, refetch } = useHistorie(q)

  return (
    <div className="bh-verlauf">
      <input type="search" className="admin-form-input" value={eingabe} aria-label="Belege suchen"
             placeholder="Suchen: Lieferant, WK-Nummer, Rechnungsnummer, Betrag"
             onChange={e => setEingabe(e.target.value)} />

      {isError && (
        <div role="alert" className="admin-table-empty">
          Der Verlauf konnte nicht geladen werden.{' '}
          <button type="button" className="admin-btn admin-btn-secondary admin-btn-sm" onClick={() => void refetch()}>
            Erneut versuchen
          </button>
        </div>
      )}
      {!data && !isError && <div className="admin-loading"><div className="admin-spinner" /> Laden…</div>}
      {data && data.eintraege.length === 0 && (
        <div className="bh-leer">{q.trim() ? `Nichts gefunden für «${q.trim()}».` : 'Noch keine gebuchten Belege.'}</div>
      )}
      {data && data.eintraege.length > 0 && (
        <ul className={`bh-historie${isFetching ? ' laedt' : ''}`}>
          {data.eintraege.map(e => (
            <li key={e.id}>
              <Zeile e={e} offen={offen === e.id} onClick={() => setOffen(o => (o === e.id ? null : e.id))} />
              {offen === e.id && <Aufgeklappt id={e.id} showToast={showToast} />}
            </li>
          ))}
        </ul>
      )}
      {data?.mehr && <div className="bh-muted">Es gibt mehr Treffer — Suche eingrenzen.</div>}
    </div>
  )
}

function Zeile({ e, offen, onClick }: { e: HistorieEintrag; offen: boolean; onClick: () => void }) {
  return (
    <button type="button" className={`bh-historie-zeile${offen ? ' offen' : ''}`} aria-expanded={offen} onClick={onClick}>
      <span className="bh-historie-kopf">
        <strong>{e.lieferant || e.file_name || 'Beleg'}</strong>
        <span className="bh-betrag">{fmtWaehrung(e.betrag, e.waehrung)}</span>
      </span>
      <span className="bh-historie-meta">
        {[e.beleg_nr, e.beleg_datum ? fmtDate(e.beleg_datum) : null, e.konto,
          e.bexio_status ? BEXIO_LABEL[e.bexio_status] : e.zahlungsweg_label].filter(Boolean).join(' · ')}
      </span>
    </button>
  )
}

function Aufgeklappt({ id, showToast }: { id: string; showToast: ToastFn }) {
  const { data, isError } = useBeleg(id)
  const konten = useKonten().data?.konten ?? []
  if (isError) return <div className="bh-hinweis sperre" role="alert">Der Beleg konnte nicht geladen werden.</div>
  if (!data) return <div className="admin-loading"><div className="admin-spinner" /> Laden…</div>
  return <BelegKarte karte={data} aktiv={false} konten={konten} showToast={showToast} onAktiv={() => {}} onFrage={() => {}} />
}
