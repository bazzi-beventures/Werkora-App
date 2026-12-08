/**
 * Datenübergaben — die Dateien, die Betriebe für die Datenpflege an Werkora
 * übergeben (Modul `datenuebergabe`). Spec: docs/specs/datenuebergabe.md §6.
 *
 * Plattform-Screen: eine Übergabe gehört zu einem Betrieb, die Liste zeigt alle.
 * Der Wähler im Kopf wirkt hier nicht (WAEHLER_OHNE_WIRKUNG), «Neue Übergabe»
 * fragt den Betrieb selbst. Das Detail hängt an der Adresse
 * (`#/datenuebergaben/<id>`) — denselben Pfad trägt die Push an den Betreiber.
 */
import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { queryClient } from '../../shared/queryClient'
import { ConfirmDialog } from '../../admin/components/ConfirmDialog'
import { fmtDate } from '../../admin/utils/format'
import type { PlatformTenant } from '../../api/platform'
import {
  duLabel, legeDatenuebergabeAn, listeDatenuebergaben, LISTE_KEY, STATUS_TEXT,
  type DatenuebergabeKategorie, type DatenuebergabeStatus,
} from '../../api/datenuebergabe'
import DatenuebergabeDetail from './DatenuebergabeDetail'
import '../../admin/datenuebergabe/datenuebergabe.css'

type Filter = DatenuebergabeStatus | 'alle'

const FILTER: { key: Filter; label: string }[] = [
  { key: 'offen', label: 'Offen' },
  { key: 'geschlossen', label: 'Abgeschlossen' },
  { key: 'alle', label: 'Alle' },
]

interface Props {
  tenants: PlatformTenant[]
  /** Übergabe aus der Adresse (`#/datenuebergaben/<id>`), sonst die Liste. */
  initialId?: string
  /** Schreibt die gewählte Übergabe in die Adresse (null = zurück zur Liste). */
  onOpen: (id: string | null) => void
}

export default function DatenuebergabenScreen({ tenants, initialId, onOpen }: Props) {
  const [filter, setFilter] = useState<Filter>('offen')
  const [neu, setNeu] = useState(false)
  const { data, isLoading, isError } = useQuery({
    queryKey: [...LISTE_KEY, filter],
    queryFn: () => listeDatenuebergaben(filter === 'alle' ? undefined : filter),
  }, queryClient)

  if (initialId) return <DatenuebergabeDetail id={initialId} onBack={() => onOpen(null)} />

  return (
    <div className="admin-page">
      <div className="admin-page-header">
        <div>
          <div className="admin-page-title">Datenübergaben</div>
          <div className="admin-page-subtitle">
            Dateien, die Betriebe für die Datenpflege übergeben haben (Modul «Datenübergabe an
            Werkora»). Nach der Übernahme abschliessen — 30 Tage später löscht der Nachtlauf die Dateien.
          </div>
        </div>
        <button type="button" className="admin-btn admin-btn-primary" onClick={() => setNeu(true)}>
          Neue Übergabe
        </button>
      </div>

      <div className="du-kopf" role="group" aria-label="Filter">
        {FILTER.map(f => (
          <button key={f.key} type="button"
            className={`admin-btn admin-btn-sm ${filter === f.key ? 'admin-btn-primary' : 'admin-btn-secondary'}`}
            aria-pressed={filter === f.key} onClick={() => setFilter(f.key)}>
            {f.label}
          </button>
        ))}
      </div>

      {isLoading && <div className="admin-loading"><div className="admin-spinner" /></div>}
      {isError && <div className="admin-form-error" role="alert">Die Übergaben liessen sich nicht laden.</div>}
      {data && data.uebergaben.length === 0 && (
        <div className="admin-empty">Keine Übergaben in dieser Ansicht.</div>
      )}
      {data && data.uebergaben.length > 0 && (
        <div className="admin-table-wrap du-abschnitt">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Nr.</th><th>Betrieb</th><th>Status</th><th>Dateien</th><th>Checkliste</th><th>Letzte Aktivität</th>
              </tr>
            </thead>
            <tbody>
              {data.uebergaben.map(u => {
                const offen = u.erwartet.filter(k => !u.erhalten.includes(k)).length
                return (
                  <tr key={u.id} className="du-zeile" onClick={() => onOpen(u.id)}>
                    <td>
                      <button type="button" className="admin-btn admin-btn-sm admin-btn-secondary"
                        onClick={(e) => { e.stopPropagation(); onOpen(u.id) }}>
                        {duLabel(u.uebergabe_no)}
                      </button>
                    </td>
                    <td>{u.betrieb}</td>
                    <td><span className={`du-status du-status-${u.status}`}>{STATUS_TEXT[u.status]}</span></td>
                    <td>
                      {u.dateien}
                      {u.ungesichtet > 0 && <span className="admin-badge"> {u.ungesichtet} neu</span>}
                    </td>
                    <td className="du-neben">
                      {u.erwartet.length === 0 ? '—' : offen === 0 ? 'vollständig' : `${offen} von ${u.erwartet.length} offen`}
                    </td>
                    <td className="du-neben">{fmtDate(u.letzte_aktivitaet)}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      {neu && data && (
        <NeueUebergabe tenants={tenants} kategorien={data.kategorien}
          onClose={() => setNeu(false)}
          onAngelegt={(id) => { setNeu(false); onOpen(id) }} />
      )}
    </div>
  )
}

function NeueUebergabe({ tenants, kategorien, onClose, onAngelegt }: {
  tenants: PlatformTenant[]
  kategorien: DatenuebergabeKategorie[]
  onClose: () => void
  onAngelegt: (id: string) => void
}) {
  const [betrieb, setBetrieb] = useState('')
  const [erwartet, setErwartet] = useState<string[]>([])
  const [notiz, setNotiz] = useState('')
  const [busy, setBusy] = useState(false)
  const [fehler, setFehler] = useState('')
  const gewaehlt = tenants.find(t => t.id === betrieb)
  const modulAus = gewaehlt !== undefined && !gewaehlt.enabled_modules.includes('datenuebergabe')

  async function anlegen() {
    setBusy(true)
    setFehler('')
    try {
      const u = await legeDatenuebergabeAn(betrieb, erwartet, notiz.trim())
      await queryClient.invalidateQueries({ queryKey: LISTE_KEY })
      onAngelegt(u.id)
    } catch (e) {
      setFehler(e instanceof Error ? e.message : 'Anlegen fehlgeschlagen')
      setBusy(false)
    }
  }

  return (
    <ConfirmDialog
      title="Neue Übergabe"
      message="Der Betrieb sieht die Checkliste unter «Daten an Werkora» und lädt dort hoch."
      confirmLabel="Anlegen"
      busy={busy}
      confirmDisabled={!betrieb}
      onConfirm={() => { void anlegen() }}
      onCancel={onClose}
    >
      <div className="du-formular">
        <label>
          <span>Betrieb</span>
          <select className="admin-form-select" value={betrieb} onChange={e => setBetrieb(e.target.value)}>
            <option value="">Bitte wählen…</option>
            {tenants.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
        </label>
        {modulAus && (
          <div className="admin-form-hint">
            Das Modul ist bei diesem Betrieb aus — er sieht die Übergabe erst, wenn es unter
            «Konfiguration» eingeschaltet ist.
          </div>
        )}
        <fieldset className="du-kategorien">
          <legend>Was wir brauchen</legend>
          {kategorien.map(k => (
            <label key={k.key}>
              <input type="checkbox" checked={erwartet.includes(k.key)}
                onChange={e => setErwartet(e.target.checked ? [...erwartet, k.key] : erwartet.filter(x => x !== k.key))} />
              {' '}{k.label}
            </label>
          ))}
        </fieldset>
        <label>
          <span>Notiz (nur intern)</span>
          <textarea className="admin-form-input" rows={2} value={notiz} onChange={e => setNotiz(e.target.value)} />
        </label>
        {fehler && <div className="admin-form-error" role="alert">{fehler}</div>}
      </div>
    </ConfirmDialog>
  )
}
