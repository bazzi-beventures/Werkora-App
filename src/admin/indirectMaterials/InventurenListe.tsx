// Reiter «Inventur» und «Termine» unter Operativ → Betriebsmaterial (Spec §9, §14.2):
// die Inventuren, laufende zuerst, und die erreichten Termine (MFK, Service, Prüfung).
// Ein Klick auf eine Inventur öffnet sie, ein Termin springt in den Stammsatz.
import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { getInventuren } from '../../api/admin/indirectMaterialInventuren'
import type { ImInventur } from '../../api/admin/indirectMaterialInventuren'
import type { ImTermin } from '../../api/admin/indirectMaterials'
import { queryClient } from '../../shared/queryClient'
import { datumZeit, faelligkeit } from './imModell'
import { INVENTUREN_KEY, STATUS_TEXT, TERMIN_TEXT, standText } from './inventurBueroModell'

type Filter = 'laufend' | 'alle'

export function TermineListe({ termine, heute, onFahrzeug, onWerkzeug }: {
  termine: ImTermin[]
  heute: string
  onFahrzeug: (id: string) => void
  onWerkzeug: (id: string) => void
}) {
  if (termine.length === 0) {
    return <div className="admin-table-empty">Kein Termin erreicht. Hier erscheinen fällige MFK, Services und Prüfungen.</div>
  }
  return (
    <div className="im-termine" aria-label="Erreichte Termine">
      <strong>Erreichte Termine</strong>
      <ul>
        {termine.map(t => (
          <li key={`${t.art}-${t.vehicle_id ?? t.indirect_material_id}`}>
            <span className="admin-badge im-badge-warn">{TERMIN_TEXT[t.art]} {faelligkeit(t.datum, heute)?.text}</span>{' '}
            <button type="button" className="im-link"
              onClick={() => (t.vehicle_id ? onFahrzeug(t.vehicle_id) : t.indirect_material_id && onWerkzeug(t.indirect_material_id))}>
              {t.name}
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}

export function InventurenListe({ onOeffnen }: { onOeffnen: (c: ImInventur) => void }) {
  const [filter, setFilter] = useState<Filter>('laufend')
  const { data, isLoading, isError, error } = useQuery({ queryKey: INVENTUREN_KEY, queryFn: () => getInventuren() }, queryClient)

  if (isLoading) return <div className="admin-loading"><div className="admin-spinner" /> Laden…</div>
  if (isError) return <div className="admin-form-error">{error instanceof Error ? error.message : 'Inventuren konnten nicht geladen werden.'}</div>
  const alle = data ?? []
  const zeilen = filter === 'laufend' ? alle.filter(c => c.status === 'offen' || c.status === 'eingereicht') : alle

  return (
    <div className="admin-table-wrap">
      <div className="admin-filter-bar im-filter">
        <select className="admin-form-select" aria-label="Status" value={filter} onChange={e => setFilter(e.target.value as Filter)}>
          <option value="laufend">Laufend</option>
          <option value="alle">Alle</option>
        </select>
      </div>
      {zeilen.length === 0 ? (
        <div className="admin-table-empty">
          {filter === 'laufend'
            ? 'Keine laufende Inventur. «Inventur starten…» legt eine an; fällige Fahrzeuginventuren erscheinen hier von selbst.'
            : 'Noch keine Inventur.'}
        </div>
      ) : (
        <table className="admin-table">
          <thead>
            <tr><th>Gestartet</th><th>Ort</th><th>Zählt</th><th>Stand</th><th>Status</th></tr>
          </thead>
          <tbody>
            {zeilen.map(c => (
              <tr key={c.id} className="im-zeile" onClick={() => onOeffnen(c)}>
                <td>{datumZeit(c.started_at)}{c.ausloeser === 'rhythmus' ? ' · Rhythmus' : ''}</td>
                <td>{c.ort_name}</td>
                <td>{c.assigned_name ?? 'Büro'}</td>
                <td>{standText(c)}</td>
                <td>
                  <span className={`admin-badge${c.status === 'eingereicht' ? ' im-badge-warn' : ''}`}>{STATUS_TEXT[c.status]}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  )
}
