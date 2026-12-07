import { useEffect, useState } from 'react'
import { reopenProject } from '../../api/admin/projects'
import { registriereProjektSperre, type ProjektSperre, type SperrAntwort } from '../../shared/projektSperre'
import { ConfirmDialog } from './ConfirmDialog'

// Nach dem Reaktivieren zeigt ein offenes Projekt-Detail sonst noch «abgeschlossen».
export const PROJEKT_REAKTIVIERT_EVENT = 'projekt:reaktiviert'

interface Offen {
  sperre: ProjektSperre
  antworte: (a: SperrAntwort) => void
}

/**
 * Rückfrage, wenn jemand auf einem abgeschlossenen Projekt etwas Neues anlegt
 * (Offerte, Rechnung, Rapport, Termin). Einmal in AdminApp gemountet; meldet sich
 * bei `shared/projektSperre.ts` an, `apiFetch` wiederholt danach den Aufruf.
 * Reaktiviert wird mit Grund «nacharbeit»: die Abnahme (Garantiefrist) bleibt stehen.
 */
export function ProjektAbgeschlossenDialog() {
  const [offen, setOffen] = useState<Offen | null>(null)
  const [busy, setBusy] = useState(false)
  const [fehler, setFehler] = useState('')

  useEffect(() => registriereProjektSperre(sperre => new Promise<SperrAntwort>(resolve => {
    setFehler('')
    setOffen({ sperre, antworte: resolve })
  })), [])

  if (!offen) return null
  const { sperre, antworte } = offen
  const archiviert = sperre.project_status === 'archiviert'
  const schliessen = (a: SperrAntwort) => { setOffen(null); antworte(a) }

  async function reaktivieren() {
    setBusy(true)
    setFehler('')
    try {
      await reopenProject(sperre.project_id, 'nacharbeit')
      window.dispatchEvent(new CustomEvent(PROJEKT_REAKTIVIERT_EVENT, { detail: sperre.project_id }))
      schliessen('nochmal')
    } catch {
      setFehler('Das Projekt liess sich nicht reaktivieren. Bitte nochmals versuchen.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <ConfirmDialog
      title={archiviert ? 'Projekt ist archiviert' : 'Projekt ist abgeschlossen'}
      message={sperre.message}
      warning={fehler || 'Reaktivieren setzt das Projekt wieder auf «Offen». Danach geht es weiter.'}
      confirmLabel="Projekt reaktivieren"
      busy={busy}
      busyLabel="Reaktivieren…"
      extraAction={sperre.trotzdem_erlaubt
        ? { label: 'Trotzdem verrechnen', onClick: () => schliessen('trotzdem'), variant: 'primary' }
        : undefined}
      onConfirm={() => { void reaktivieren() }}
      onCancel={() => schliessen(null)}
    />
  )
}
