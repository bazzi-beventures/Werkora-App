import { useEffect, useState } from 'react'
import { ladeGespraech, stelleFrage, type Gespraech, type Nachricht } from '../../api/assistent'
import type { AdminScreen } from '../useAdminNav'
import BetaBadge from '../../shared/BetaBadge'
import ChatTab from './ChatTab'
import DatenpflegeTab from './DatenpflegeTab'
import FaehigkeitenTab from './FaehigkeitenTab'
import VerlaufTab from './VerlaufTab'
import { listeNeuLaden, useGespraeche } from './useAssistent'
import './assistent.css'

/**
 * «Assistent» — der Büro-Assistent (Modul `buero_assistent`), Spec
 * docs/specs/buero-assistent-chat.md. Aufbau wie der Buchhaltungsassistent: Reiter
 * «Chat» und «Verlauf». Der Assistent sucht in Mails und Werkora und schlägt eine
 * Antwort vor; er sendet nichts. Der Reiter «Datenpflege» (docs/specs/assistent-datenpflege.md)
 * führt Dubletten zusammen und räumt Veraltetes auf — nur nach Klick, mit Rückgängig.
 *
 * `startMail`: Einstieg aus dem Eingang («Mit Assistent antworten») — das erste
 * Gespräch hängt an dieser Mail.
 */

type Reiter = 'chat' | 'verlauf' | 'kann' | 'pflege'

const REITER_LABEL: Record<Reiter, string> = { chat: 'Chat', verlauf: 'Verlauf', kann: 'Was er kann', pflege: 'Datenpflege' }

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
  /** Beispielfrage aus «Was er kann», steht im Chat zum Ergänzen bereit. */
  const [vorlage, setVorlage] = useState('')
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
    setVorlage('')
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
          <div className="admin-page-title">KI-Assistent <BetaBadge /></div>
          <div className="admin-page-subtitle">Mails und Projekte durchsuchen, Antworten vorbereiten, Daten aufräumen</div>
        </div>
        <div className="as-umschalter" role="group" aria-label="Ansicht">
          {(Object.keys(REITER_LABEL) as Reiter[]).map(r => (
            <button key={r} type="button" aria-pressed={reiter === r}
                    className={`admin-btn ${reiter === r ? 'admin-btn-primary' : 'admin-btn-secondary'}`}
                    onClick={() => setReiter(r)}>
              {REITER_LABEL[r]}
            </button>
          ))}
        </div>
      </div>
      {ladeFehler && <div className="as-hinweis" role="alert">{ladeFehler}</div>}
      {reiter === 'chat' && (
        <ChatTab nachrichten={nachrichten} setNachrichten={setNachrichten} mailAn={mailAn}
                 startText={mailItem ? 'Bitte schlag mir eine Antwort auf diese Mail vor: ' : vorlage}
                 onFrage={frage} onNeu={neu} onNav={onNav} />
      )}
      {reiter === 'verlauf' && <VerlaufTab onOeffnen={g => void oeffnen(g)} />}
      {reiter === 'kann' && (
        <FaehigkeitenTab onFrage={t => { setVorlage(t); setReiter('chat') }} onPflege={() => setReiter('pflege')} />
      )}
      {reiter === 'pflege' && <DatenpflegeTab onNav={onNav} />}
    </div>
  )
}
