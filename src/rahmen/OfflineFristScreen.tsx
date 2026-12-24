// Zu lange ohne Netz (docs/specs/sicherheits-audit-2026-11.md §5.3.2): ein verlorenes
// Handy im Flugmodus erfährt nie, dass das Büro es gesperrt hat. Nach der Frist zeigt
// die App darum keine gespeicherten Daten mehr. Stempeln geht weiter — es zeigt nichts
// und wird erst mit gültiger Sitzung gesendet.
import { useState } from 'react'
import { OFFLINE_FRIST_TAGE } from '../api/startSnapshot'

interface Props {
  onPruefen: () => Promise<void>
  onStempeln?: () => void
}

export function OfflineFristScreen({ onPruefen, onStempeln }: Props) {
  const [laeuft, setLaeuft] = useState(false)
  const [erfolglos, setErfolglos] = useState(false)

  async function pruefen() {
    setLaeuft(true)
    setErfolglos(false)
    await onPruefen()
    // Klappt es, verschwindet dieser Bildschirm.
    setLaeuft(false)
    setErfolglos(true)
  }

  return (
    <div className="auth-screen">
      <div className="auth-title">Bitte einmal mit Netz öffnen</div>
      <div className="auth-sub">
        Die App war seit über {OFFLINE_FRIST_TAGE} Tagen nicht mehr verbunden. Zum Schutz der
        Kundendaten zeigt sie Projekte und Pläne erst wieder, wenn du kurz Empfang hast.
        Was du erfasst hast, bleibt auf dem Gerät und wird danach gesendet.
      </div>
      {erfolglos && <p className="error-msg">Noch keine Verbindung.</p>}
      <button className="btn-primary" onClick={() => void pruefen()} disabled={laeuft}>
        {laeuft ? 'Verbinde…' : 'Nochmals verbinden'}
      </button>
      {onStempeln && (
        <button className="btn-secondary" onClick={onStempeln}>Arbeitszeit stempeln</button>
      )}
    </div>
  )
}
