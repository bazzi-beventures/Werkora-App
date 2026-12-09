// Ansicht «Meldungen» (Spec §5.7, §8): was Monteure in der App als «defekt» oder «verloren»
// gemeldet haben. Die Meldung ändert keinen Bestand — das Büro öffnet den Gegenstand,
// bucht um, führt ihn als defekt oder scheidet ihn aus und setzt die Meldung dann auf
// «erledigt».
import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { erledigeMeldung, getMeldungen, meldungFotoUrl } from '../../api/admin/indirectMaterialMeldungen'
import type { ImMeldung } from '../../api/admin/indirectMaterialMeldungen'
import { queryClient } from '../../shared/queryClient'
import { IM_KEY, datumZeit } from './imModell'

const MELDUNGEN_KEY = [...IM_KEY, 'meldungen'] as const
const ART: Record<ImMeldung['art'], string> = { defekt: 'Defekt', verloren: 'Verloren' }

export function MeldungenListe({ onGegenstand }: { onGegenstand: (materialId: string) => void }) {
  const [filter, setFilter] = useState<'offen' | 'alle'>('offen')
  const [fehler, setFehler] = useState('')
  const { data, isLoading, isError, error } = useQuery({
    queryKey: [...MELDUNGEN_KEY, filter],
    queryFn: () => getMeldungen(filter === 'offen' ? 'offen' : undefined),
  }, queryClient)

  async function erledigen(m: ImMeldung) {
    setFehler('')
    try {
      await erledigeMeldung(m.id, null)
      await queryClient.invalidateQueries({ queryKey: IM_KEY })
    } catch (e) {
      setFehler(e instanceof Error ? e.message : 'Erledigen fehlgeschlagen')
    }
  }

  if (isLoading) return <div className="admin-loading"><div className="admin-spinner" /> Laden…</div>
  if (isError) return <div className="admin-form-error">{error instanceof Error ? error.message : 'Meldungen konnten nicht geladen werden.'}</div>
  const zeilen = data ?? []

  return (
    <div className="admin-table-wrap">
      <div className="admin-filter-bar im-filter">
        <select className="admin-form-select" aria-label="Status" value={filter}
          onChange={e => setFilter(e.target.value as 'offen' | 'alle')}>
          <option value="offen">Offen</option>
          <option value="alle">Alle</option>
        </select>
      </div>
      {fehler && <div className="admin-form-error">{fehler}</div>}
      {zeilen.length === 0 ? (
        <div className="admin-table-empty">
          {filter === 'offen' ? 'Keine offene Meldung. Monteure melden unter «Mein Fahrzeug» in der App.' : 'Noch keine Meldung.'}
        </div>
      ) : (
        <table className="admin-table">
          <thead>
            <tr><th>Datum</th><th>Art</th><th>Gegenstand</th><th>Von</th><th>Text</th><th>Foto</th><th /></tr>
          </thead>
          <tbody>
            {zeilen.map(m => (
              <tr key={m.id}>
                <td>{datumZeit(m.created_at)}</td>
                <td><span className={`admin-badge${m.status === 'offen' ? ' im-badge-warn' : ''}`}>{ART[m.art]}</span></td>
                <td>
                  <button type="button" className="im-link" onClick={() => onGegenstand(m.indirect_material_id)}>
                    {m.bezeichnung}{m.inventar_nr ? ` (Nr. ${m.inventar_nr})` : ''}
                  </button>
                </td>
                <td>{m.staff_name ?? '—'}</td>
                <td>{m.text ?? '—'}</td>
                <td>{m.hat_foto ? <a href={meldungFotoUrl(m.id)} target="_blank" rel="noreferrer">Foto</a> : '—'}</td>
                <td>
                  {m.status === 'offen'
                    ? <button type="button" className="admin-btn admin-btn-secondary" onClick={() => void erledigen(m)}>Erledigt</button>
                    : <span className="admin-badge">erledigt {datumZeit(m.erledigt_at ?? '')}</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  )
}
