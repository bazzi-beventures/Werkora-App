// Austritt erfassen: ausblenden statt anonymisieren (docs/specs/mitarbeiter-austritt.md §3.2).
// Die Person verschwindet aus Auswahlen und Planung und kann sich nicht mehr anmelden;
// Stunden, Rapporte und Unterlagen bleiben. Rückgängig unter «Ausgetretene anzeigen».
import { useState } from 'react'
import { backdropCloseProps } from '../../shared/backdropClose'
import { erfasseAustritt } from '../../api/admin/austritt'
import { todayISO } from '../utils/format'
import { ImPersonLink } from '../indirectMaterials/ImPersonLink'

interface Props {
  person: { id: string; name: string }
  // Indirect Materials (Lager + Beta-Flag): Hinweis «Noch zugeteilt: Bus 3, 14 Werkzeuge» mit Link —
  // keine Sperre, der Austritt kann vor der Rückgabe liegen (indirect-materials.md §6.4).
  onIndirectMaterials?: (ziel: string) => void
  onClose: () => void
  onDone: () => void
}

export function AustrittDialog({ person, onIndirectMaterials, onClose, onDone }: Props) {
  const heute = todayISO()
  const [datum, setDatum] = useState(heute)
  const [busy, setBusy] = useState(false)
  const [fehler, setFehler] = useState('')

  async function speichern() {
    setBusy(true)
    setFehler('')
    try {
      await erfasseAustritt(person.id, datum)
      onDone()
    } catch (e) {
      setFehler(e instanceof Error && e.message ? e.message : 'Austritt konnte nicht erfasst werden.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="admin-modal-overlay" {...backdropCloseProps(() => { if (!busy) onClose() })}>
      <div className="admin-modal" role="dialog" aria-label="Austritt erfassen" onClick={e => e.stopPropagation()}>
        <div className="admin-modal-title">Austritt erfassen</div>
        <div style={{ padding: '0 24px', color: 'var(--muted)' }}>
          <p>
            <strong>{person.name}</strong> verschwindet aus Auswahlen und Planung und kann sich nicht
            mehr anmelden. Stunden, Rapporte und Unterlagen bleiben erhalten (Aufbewahrungspflicht).
            Rückgängig unter «Ausgetretene anzeigen».
          </p>
          {onIndirectMaterials && <ImPersonLink staffId={person.id} onOeffnen={onIndirectMaterials} hinweis />}
          <label className="admin-form-label" htmlFor="austritt-am">Letzter Arbeitstag</label>
          <input
            id="austritt-am"
            type="date"
            className="admin-input"
            value={datum}
            max={heute}
            onChange={e => setDatum(e.target.value)}
          />
          {fehler && <p role="alert" style={{ color: 'var(--danger, #c0392b)' }}>{fehler}</p>}
        </div>
        <div className="admin-modal-footer">
          <button className="admin-btn" onClick={onClose} disabled={busy}>Abbrechen</button>
          <button className="admin-btn admin-btn-danger" onClick={() => void speichern()} disabled={busy || !datum}>
            {busy ? 'Speichern…' : 'Austritt erfassen'}
          </button>
        </div>
      </div>
    </div>
  )
}
