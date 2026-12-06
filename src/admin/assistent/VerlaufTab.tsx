import { useState } from 'react'
import { loescheGespraech, type Gespraech } from '../../api/assistent'
import { datumKurz } from './assistentLogik'
import { listeNeuLaden, useGespraeche } from './useAssistent'

/**
 * Reiter «Verlauf» — die eigenen Gespräche, zuletzt benutzte zuerst (Spec §6.1).
 * Ein Klick öffnet das Gespräch im Chat zum Weiterschreiben.
 */
export default function VerlaufTab({ onOeffnen }: { onOeffnen: (g: Gespraech) => void }) {
  const [q, setQ] = useState('')
  const { data, isError, refetch } = useGespraeche(q)

  if (isError) {
    return (
      <div role="alert" className="admin-table-empty">
        Der Verlauf konnte nicht geladen werden.{' '}
        <button type="button" className="admin-btn admin-btn-secondary admin-btn-sm" onClick={() => void refetch()}>
          Erneut versuchen
        </button>
      </div>
    )
  }

  return (
    <div className="as-verlauf">
      <input className="admin-form-input" type="search" value={q} placeholder="Gespräche durchsuchen"
             aria-label="Gespräche durchsuchen" onChange={e => setQ(e.target.value)} />
      {!data && <div className="admin-loading"><div className="admin-spinner" /> Laden…</div>}
      {data && data.gespraeche.length === 0 && (
        <div className="as-leer">Noch keine Gespräche{q.trim() ? ' zu dieser Suche' : ''}.</div>
      )}
      {data?.gespraeche.map(g => (
        <div key={g.id} className="as-karte as-zeile">
          <button type="button" className="as-link" onClick={() => onOeffnen(g)}>{g.titel || 'Gespräch'}</button>
          <span className="as-muted">{datumKurz(g.zuletzt_am)}</span>
          <button type="button" className="admin-btn admin-btn-secondary admin-btn-sm" aria-label={`Gespräch «${g.titel}» löschen`}
                  onClick={() => void loescheGespraech(g.id).then(listeNeuLaden)}>
            Löschen
          </button>
        </div>
      ))}
      {data && <div className="as-muted">Gespräche sieht nur, wer sie geführt hat; sie werden nach {data.frist_tage} Tagen gelöscht.</div>}
    </div>
  )
}
