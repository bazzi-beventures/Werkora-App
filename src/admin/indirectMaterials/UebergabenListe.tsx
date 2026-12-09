// Ansicht «Übergaben» (Spec §6, E16): alle Übergaben und Rücknahmen, offene zuerst
// gefiltert. Ein Klick öffnet den Vorgang mit Protokoll und Abschluss.
import { useQuery } from '@tanstack/react-query'
import { useMemo, useState } from 'react'
import { getUebergaben } from '../../api/admin/indirectMaterialUebergaben'
import type { ImUebergabe } from '../../api/admin/indirectMaterialUebergaben'
import { queryClient } from '../../shared/queryClient'
import { IM_KEY, datumZeit } from './imModell'
import { ART_TEXT, abschlussText, filtereUebergaben } from './uebergabeModell'
import type { UebergabeFilter } from './uebergabeModell'

const UEBERGABEN_KEY = [...IM_KEY, 'uebergaben'] as const

export function UebergabenListe({ onOeffnen }: { onOeffnen: (v: ImUebergabe) => void }) {
  const [filter, setFilter] = useState<UebergabeFilter>('offen')
  const [suche, setSuche] = useState('')
  const { data, isLoading, isError, error } = useQuery({ queryKey: UEBERGABEN_KEY, queryFn: () => getUebergaben() }, queryClient)
  const zeilen = useMemo(() => filtereUebergaben(data ?? [], filter, suche), [data, filter, suche])

  if (isLoading) return <div className="admin-loading"><div className="admin-spinner" /> Laden…</div>
  if (isError) return <div className="admin-form-error">{error instanceof Error ? error.message : 'Übergaben konnten nicht geladen werden.'}</div>

  return (
    <div className="admin-table-wrap">
      <div className="admin-filter-bar im-filter">
        <input className="admin-search" placeholder="Person oder Fahrzeug…" value={suche} onChange={e => setSuche(e.target.value)} />
        <select className="admin-form-select" aria-label="Status" value={filter} onChange={e => setFilter(e.target.value as UebergabeFilter)}>
          <option value="offen">Offen</option>
          <option value="alle">Alle</option>
        </select>
      </div>
      {zeilen.length === 0 ? (
        <div className="admin-table-empty">
          {filter === 'offen' ? 'Nichts offen. «Übergeben» und «Zurücknehmen» stehen auch am Fahrzeug.' : 'Noch keine Übergabe.'}
        </div>
      ) : (
        <table className="admin-table">
          <thead>
            <tr><th>Datum</th><th>Art</th><th>Person</th><th>Fahrzeug</th><th>Positionen</th><th>Status</th></tr>
          </thead>
          <tbody>
            {zeilen.map(v => (
              <tr key={v.id} className="im-zeile" onClick={() => onOeffnen(v)}>
                <td>{datumZeit(v.created_at)}</td>
                <td>{ART_TEXT[v.art]}</td>
                <td>{v.staff_name}</td>
                <td>{v.vehicle_name ?? '—'}</td>
                <td>{v.positionen.length}</td>
                <td>
                  <span className={`admin-badge${v.status === 'offen' ? ' im-badge-warn' : ''}`}>{abschlussText(v)}</span>
                  {v.fehlende > 0 && <div className="im-faellig-vorbei">{v.fehlende} fehlt</div>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  )
}
