// Reiter «Meldungen» unter Operativ → Betriebsmaterial (Spec §14.5): aus der App
// («defekt», «verloren», am Gegenstand oder am Fahrzeug) und aus der Bestätigung einer
// Übergabe («Mangel», «nicht erhalten», «Einwand»). Ablauf: Übernehmen → Erledigen.
import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { getMeldungen, meldungFotoUrl } from '../../api/admin/indirectMaterialMeldungen'
import type { ImMeldung } from '../../api/admin/indirectMaterialMeldungen'
import type { ImUebersicht } from '../../api/admin/indirectMaterials'
import { queryClient } from '../../shared/queryClient'
import { MeldungSchrittDialog } from './MeldungSchrittDialog'
import type { MeldungSchritt } from './MeldungSchrittDialog'
import { IM_KEY, datumZeit } from './imModell'
import { ERGEBNIS_TEXT, MELDUNG_ART_TEXT, MELDUNG_STATUS_TEXT, istPendent, kannErledigen, kannUebernehmen } from './meldungModell'

const MELDUNGEN_KEY = [...IM_KEY, 'meldungen'] as const

export function MeldungenListe({ uebersicht, onStammsatz, onVorgang }: {
  uebersicht: ImUebersicht
  /** Gegenstand oder Fahrzeug unter «Material / Lager» öffnen. */
  onStammsatz: (m: ImMeldung) => void
  /** Den Vorgang öffnen, aus dessen Bestätigung die Meldung stammt. */
  onVorgang: (handoverId: string) => void
}) {
  const [filter, setFilter] = useState<'offen' | 'alle'>('offen')
  const [schritt, setSchritt] = useState<{ m: ImMeldung; s: MeldungSchritt } | null>(null)
  const { data, isLoading, isError, error } = useQuery({
    queryKey: [...MELDUNGEN_KEY, filter],
    queryFn: () => getMeldungen(filter === 'offen' ? 'offen' : undefined),
  }, queryClient)

  if (isLoading) return <div className="admin-loading"><div className="admin-spinner" /> Laden…</div>
  if (isError) return <div className="admin-form-error">{error instanceof Error ? error.message : 'Meldungen konnten nicht geladen werden.'}</div>
  const zeilen = data ?? []
  const stammsatz = (m: ImMeldung) => uebersicht.materialien.find(s => s.id === m.indirect_material_id)
  const fahrzeug = (m: ImMeldung) => uebersicht.fahrzeuge.find(f => f.id === m.vehicle_id)

  return (
    <div className="admin-table-wrap">
      <div className="admin-filter-bar im-filter">
        <select className="admin-form-select" aria-label="Status" value={filter}
          onChange={e => setFilter(e.target.value as 'offen' | 'alle')}>
          <option value="offen">Offen</option>
          <option value="alle">Alle</option>
        </select>
      </div>
      {zeilen.length === 0 ? (
        <div className="admin-table-empty">
          {filter === 'offen'
            ? 'Keine offene Meldung. Hier erscheint, was Mitarbeiter in der App als defekt oder verloren melden oder bei einer Übergabe bemängeln.'
            : 'Noch keine Meldung.'}
        </div>
      ) : (
        <table className="admin-table">
          <thead>
            <tr><th>Datum</th><th>Art</th><th>Gegenstand oder Fahrzeug</th><th>Von</th><th>Text</th><th>Foto</th><th>Status</th><th /></tr>
          </thead>
          <tbody>
            {zeilen.map(m => (
              <tr key={m.id}>
                <td>{datumZeit(m.created_at)}</td>
                <td><span className={`admin-badge${istPendent(m) ? ' im-badge-warn' : ''}`}>{MELDUNG_ART_TEXT[m.art]}</span></td>
                <td>
                  <button type="button" className="im-link" onClick={() => onStammsatz(m)}>
                    {m.vehicle_id ? 'Fahrzeug ' : ''}{m.bezeichnung}{m.inventar_nr ? ` (Nr. ${m.inventar_nr})` : ''}
                  </button>
                  {m.handover_id && (
                    <div><button type="button" className="im-link im-leise" onClick={() => onVorgang(m.handover_id!)}>aus Übergabe →</button></div>
                  )}
                </td>
                <td>{m.staff_name ?? '—'}</td>
                <td>{m.text ?? '—'}</td>
                <td>{m.hat_foto ? <a href={meldungFotoUrl(m.id)} target="_blank" rel="noreferrer">Foto</a> : '—'}</td>
                <td>
                  <span className="admin-badge">{MELDUNG_STATUS_TEXT[m.status]}</span>
                  {m.status === 'erledigt' && m.ergebnis && <div className="im-leise">{ERGEBNIS_TEXT[m.ergebnis]}</div>}
                  {m.status === 'zurueckgezogen' && m.zurueckgezogen_grund && <div className="im-leise">{m.zurueckgezogen_grund}</div>}
                  {(m.erledigt_notiz || m.buero_notiz) && <div className="im-leise">Büro: {m.erledigt_notiz ?? m.buero_notiz}</div>}
                </td>
                <td className="im-rechts">
                  <div className="im-knoepfe">
                    {kannUebernehmen(m) && (
                      <button type="button" className="admin-btn admin-btn-secondary admin-btn-sm"
                        onClick={() => setSchritt({ m, s: 'uebernehmen' })}>Übernehmen…</button>
                    )}
                    {kannErledigen(m) && (
                      <button type="button" className="admin-btn admin-btn-secondary admin-btn-sm"
                        onClick={() => setSchritt({ m, s: 'erledigen' })}>Erledigen…</button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {schritt && (
        <MeldungSchrittDialog key={`${schritt.m.id}-${schritt.s}`} meldung={schritt.m} schritt={schritt.s}
          stammsatz={stammsatz(schritt.m)} fahrzeug={fahrzeug(schritt.m)}
          onStammsatz={() => { const m = schritt.m; setSchritt(null); onStammsatz(m) }}
          onClose={() => setSchritt(null)} />
      )}
    </div>
  )
}
