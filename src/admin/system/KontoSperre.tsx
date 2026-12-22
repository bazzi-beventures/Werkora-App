import { useState } from 'react'
import { entsperreBenutzer, sperreBenutzer } from '../../api/admin/kontoSperre'
import { ConfirmDialog } from '../components/ConfirmDialog'

interface Props {
  userId: string
  name: string
  gesperrt: boolean
  onGeaendert: (gesperrt: boolean, meldung: string) => void
}

/** «Benutzer sperren» — der Weg bei verlorenem oder gestohlenem Handy. Entfernt auch
 *  die Passkeys; nach dem Entsperren braucht die Person darum eine neue PIN. */
export function KontoSperre({ userId, name, gesperrt, onGeaendert }: Props) {
  const [fragt, setFragt] = useState(false)
  const [laeuft, setLaeuft] = useState(false)
  const [fehler, setFehler] = useState('')

  async function ausfuehren() {
    setLaeuft(true)
    setFehler('')
    try {
      const res = await (gesperrt ? entsperreBenutzer(userId) : sperreBenutzer(userId))
      onGeaendert(!gesperrt, res.message ?? (gesperrt ? 'Benutzer entsperrt' : 'Benutzer gesperrt'))
    } catch (err: unknown) {
      setFehler(err instanceof Error && err.message ? err.message : 'Das hat nicht geklappt. Bitte nochmals versuchen.')
    } finally {
      setLaeuft(false)
      setFragt(false)
    }
  }

  return (
    <div className="admin-table-wrap" style={{ padding: 20 }}>
      <div className="admin-section-title">{gesperrt ? 'Zugang gesperrt' : 'Zugang sperren'}</div>
      <p style={{ fontSize: 13, color: 'var(--muted)', margin: '10px 0 14px' }}>
        {gesperrt
          ? 'Diese Person kann sich nicht anmelden. Nach dem Entsperren richtet sie ihr Gerät mit einer neuen PIN ein.'
          : 'Bei verlorenem oder gestohlenem Handy: meldet die Person überall ab und entfernt ihre Passkeys. '
            + 'Stunden, Rapporte und Planung bleiben.'}
      </p>
      {fehler && <div className="admin-form-error" style={{ marginBottom: 12 }}>{fehler}</div>}
      <button
        type="button"
        className={`admin-btn ${gesperrt ? 'admin-btn-secondary' : 'admin-btn-danger'}`}
        style={{ width: '100%', justifyContent: 'center' }}
        disabled={laeuft}
        onClick={() => (gesperrt ? void ausfuehren() : setFragt(true))}
      >
        {gesperrt ? (laeuft ? 'Entsperre…' : 'Benutzer entsperren') : 'Benutzer sperren'}
      </button>

      {fragt && (
        <ConfirmDialog
          title={`${name} sperren?`}
          message="Die Person wird sofort auf allen Geräten abgemeldet, ihre Passkeys werden entfernt. Nach dem Entsperren braucht sie eine neue PIN oder ihr Passwort."
          confirmLabel="Sperren"
          busyLabel="Sperre…"
          busy={laeuft}
          variant="danger"
          onCancel={() => setFragt(false)}
          onConfirm={() => void ausfuehren()}
        />
      )}
    </div>
  )
}
