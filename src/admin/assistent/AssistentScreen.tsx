import { useEffect, useState } from 'react'
import { ladeGespraech, stelleFrage, type Gespraech, type Nachricht } from '../../api/assistent'
import type { AdminScreen } from '../useAdminNav'
import BetaBadge from '../../shared/BetaBadge'
import ChatTab from './ChatTab'
import VerlaufTab from './VerlaufTab'
import { listeNeuLaden, useGespraeche } from './useAssistent'
import './assistent.css'

/**
 * «Assistent» — der Büro-Assistent (Modul `buero_assistent`), Spec
 * docs/specs/buero-assistent-chat.md. Aufbau wie der Buchhaltungsassistent: Reiter
 * «Chat» und «Verlauf». Der Assistent sucht in Mails und Werkora und schlägt eine
 * Antwort vor; er sendet nichts und schreibt nichts in die Stammdaten.
 *
 * `startMail`: Einstieg aus dem Eingang («Mit Assistent antworten») — das erste
 * Gespräch hängt an dieser Mail.
 */

type Reiter = 'chat' | 'verlauf'

interface Props {
  startMail?: string
  onConsumed?: () => void
  onNav: (screen: AdminScreen, id?: string) => void
}

export default function AssistentScreen({ startMail, onConsumed, onNav }: Props) {
  const [reiter, setReiter] = useState<Reiter>('chat')
  const [gespraech, setGespraech] = useState<Gespraech | null>(null)
  const [nachrichten, setNachrichten] = useState<Nachricht[]>([])
  const [mailItem, setMailItem] = useState<string | null>(startMail ?? null)
  const [ladeFehler, setLadeFehler] = useState<string | null>(null)
  const mailAn = useGespraeche('').data?.mail_an ?? false

  useEffect(() => {
    if (!startMail) return
    setGespraech(null)
    setNachrichten([])
    setMailItem(startMail)
    setReiter('chat')
    onConsumed?.()
  }, [startMail, onConsumed])

  async function frage(text: string, mailText: string | null) {
    const a = await stelleFrage({
      text, gespraech_id: gespraech?.id ?? null, mail_item_id: gespraech ? null : mailItem, mail_text: mailText,
    })
    setGespraech(a.gespraech)
    setMailItem(null)
    setNachrichten(alt => [...alt, ...a.nachrichten])
    void listeNeuLaden()
  }

  async function oeffnen(g: Gespraech) {
    setLadeFehler(null)
    try {
      const d = await ladeGespraech(g.id)
      setGespraech(d.gespraech)
      setNachrichten(d.nachrichten)
      setMailItem(null)
      setReiter('chat')
    } catch {
      setLadeFehler('Das Gespräch konnte nicht geöffnet werden.')
    }
  }

  function neu() {
    setGespraech(null)
    setNachrichten([])
    setMailItem(null)
  }

  return (
    <div className="admin-page admin-page-wide">
      <div className="admin-page-header">
        <div>
          <div className="admin-page-title">Assistent <BetaBadge /></div>
          <div className="admin-page-subtitle">Mails und Projekte durchsuchen, Antworten vorbereiten</div>
        </div>
        <div className="as-umschalter" role="group" aria-label="Ansicht">
          {(['chat', 'verlauf'] as Reiter[]).map(r => (
            <button key={r} type="button" aria-pressed={reiter === r}
                    className={`admin-btn ${reiter === r ? 'admin-btn-primary' : 'admin-btn-secondary'}`}
                    onClick={() => setReiter(r)}>
              {r === 'chat' ? 'Chat' : 'Verlauf'}
            </button>
          ))}
        </div>
      </div>
      {ladeFehler && <div className="as-hinweis" role="alert">{ladeFehler}</div>}
      {reiter === 'chat' ? (
        <ChatTab nachrichten={nachrichten} setNachrichten={setNachrichten} mailAn={mailAn}
                 startText={mailItem ? 'Bitte schlag mir eine Antwort auf diese Mail vor: ' : ''}
                 onFrage={frage} onNeu={neu} onNav={onNav} />
      ) : (
        <VerlaufTab onOeffnen={g => void oeffnen(g)} />
      )}
    </div>
  )
}
