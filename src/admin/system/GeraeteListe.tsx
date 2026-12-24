import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { entferneGeraet, listGeraete, type Geraet } from '../../api/admin/geraete'
import { ApiError } from '../../api/client'
import { queryClient } from '../../shared/queryClient'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { fmtTag } from '../utils/format'
import './GeraeteListe.css'

interface Props {
  userId: string
  onEntfernt: (meldung: string) => void
}

/** Geräte eines Benutzers, einzeln abmeldbar. Fürs verlorene Handy ist «Benutzer
 *  sperren» daneben der sichere Weg: dort zählt nicht, welcher Eintrag es war. */
export function GeraeteListe({ userId, onEntfernt }: Props) {
  const [frage, setFrage] = useState<Geraet | null>(null)
  const [laeuft, setLaeuft] = useState(false)
  const [fehler, setFehler] = useState('')
  const { data, error, refetch } = useQuery(
    { queryKey: ['benutzer-geraete', userId], queryFn: () => listGeraete(userId) }, queryClient)

  // Konten über der eigenen Stufe und Betreiber-Konten: nichts zu zeigen.
  if (error instanceof ApiError && error.status === 403) return null

  async function entfernen(g: Geraet) {
    setLaeuft(true)
    setFehler('')
    try {
      const res = await entferneGeraet(userId, g.id)
      onEntfernt(res.message ?? 'Gerät abgemeldet')
    } catch (err: unknown) {
      setFehler(err instanceof Error && err.message ? err.message : 'Das hat nicht geklappt. Bitte nochmals versuchen.')
    } finally {
      setLaeuft(false)
      setFrage(null)
      void refetch()
    }
  }

  return (
    <div className="admin-table-wrap" style={{ padding: 20 }}>
      <div className="admin-section-title">Geräte</div>
      {fehler && <div className="admin-form-error" style={{ marginTop: 12 }}>{fehler}</div>}
      {error && <p className="geraete-liste-info">Die Geräte liessen sich nicht laden.</p>}
      {data?.length === 0 && <p className="geraete-liste-info">Auf keinem Gerät angemeldet.</p>}
      <ul className="geraete-liste">
        {data?.map(g => (
          <li key={g.id}>
            <div>
              <div className="geraete-liste-name">{g.name}</div>
              <div className="geraete-liste-info">
                {g.art === 'passkey' ? 'Passkey, eingerichtet' : 'Angemeldet'} {fmtTag(g.seit)}
                {g.zuletzt && `, zuletzt ${fmtTag(g.zuletzt)}`}
              </div>
            </div>
            {g.dieses_geraet
              ? <span className="geraete-liste-info">Dieses Gerät</span>
              : (
                <button
                  type="button" className="admin-btn admin-btn-secondary" disabled={laeuft}
                  aria-label={`${g.name} abmelden`} onClick={() => setFrage(g)}
                >
                  Abmelden
                </button>
              )}
          </li>
        ))}
      </ul>

      {frage && (
        <ConfirmDialog
          title={`${frage.name} abmelden?`}
          message={frage.art === 'passkey'
            ? 'Der Passkey wird entfernt. Für dieses Gerät braucht es danach eine neue PIN oder das Passwort.'
            : 'Die Anmeldung endet sofort. Mit Passwort oder Passkey ist dort eine neue möglich.'}
          confirmLabel="Abmelden"
          busyLabel="Melde ab…"
          busy={laeuft}
          variant="danger"
          onCancel={() => setFrage(null)}
          onConfirm={() => void entfernen(frage)}
        />
      )}
    </div>
  )
}
