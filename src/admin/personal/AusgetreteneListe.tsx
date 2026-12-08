// Ausgetretene Personen mit «Wieder aktivieren» (docs/specs/mitarbeiter-austritt.md §3.2).
// Liegt hinter dem Umschalter «Ausgetretene anzeigen» der Mitarbeiterliste.
import { useEffect, useState } from 'react'
import { AusgetretenePerson, listAusgetretene, wiederAktivieren } from '../../api/admin/austritt'
import { fmtTag } from '../utils/format'

interface Props {
  suche: string
  // Nach dem Reaktivieren muss die aktive Liste neu laden.
  onReaktiviert: () => void
}

export function AusgetreteneListe({ suche, onReaktiviert }: Props) {
  const [personen, setPersonen] = useState<AusgetretenePerson[] | null>(null)
  const [fehler, setFehler] = useState('')
  const [busyId, setBusyId] = useState<string | null>(null)

  async function laden() {
    setFehler('')
    try {
      setPersonen(await listAusgetretene())
    } catch {
      setFehler('Ausgetretene konnten nicht geladen werden.')
      setPersonen([])
    }
  }

  useEffect(() => { void laden() }, [])

  async function reaktivieren(p: AusgetretenePerson) {
    setBusyId(p.id)
    setFehler('')
    try {
      await wiederAktivieren(p.id)
      await laden()
      onReaktiviert()
    } catch (e) {
      setFehler(e instanceof Error && e.message ? e.message : 'Wieder aktivieren fehlgeschlagen.')
    } finally {
      setBusyId(null)
    }
  }

  if (personen === null) return <div className="admin-loading"><div className="admin-spinner" /> Laden…</div>
  const q = suche.trim().toLowerCase()
  const sichtbar = q
    ? personen.filter(p => [p.name, p.kuerzel, p.funktion].some(v => v?.toLowerCase().includes(q)))
    : personen

  return (
    <div style={{ marginTop: 24 }}>
      <div className="admin-page-subtitle" style={{ margin: '0 0 8px' }}>
        Ausgetreten ({personen.length}) — ausgeblendet, Daten bleiben erhalten
      </div>
      {fehler && <p role="alert" style={{ color: 'var(--danger, #c0392b)' }}>{fehler}</p>}
      <table className="admin-table">
        <thead>
          <tr><th>Name</th><th>Kürzel</th><th>Funktion</th><th>Ausgetreten am</th><th></th></tr>
        </thead>
        <tbody>
          {sichtbar.length === 0 ? (
            <tr><td colSpan={5} className="admin-table-empty">Keine ausgetretenen Personen.</td></tr>
          ) : sichtbar.map(p => (
            <tr key={p.id}>
              <td className="primary">{p.name}</td>
              <td className="secondary">{p.kuerzel || '—'}</td>
              <td>{p.funktion || '—'}</td>
              <td className="secondary">{fmtTag(p.austritt_am)}</td>
              <td>
                <button
                  className="admin-btn admin-btn-secondary admin-btn-sm"
                  disabled={busyId !== null}
                  onClick={() => void reaktivieren(p)}
                >
                  {busyId === p.id ? 'Aktivieren…' : 'Wieder aktivieren'}
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
