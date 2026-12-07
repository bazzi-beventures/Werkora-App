import { useEffect, useRef, useState } from 'react'
import { ApiError } from '../../api/client'
import type { Nachricht } from '../../api/assistent'
import type { AdminScreen } from '../useAdminNav'
import { BEISPIELE, ersetzeNachricht } from './assistentLogik'
import { PFLEGE_BEISPIELE } from './datenpflegeLogik'
import { EntwurfKarte, FundstellenKarte, RueckfrageKarte } from './Karten'
import { DatenleichenKarte, DublettenKarte } from './PflegeKarten'

/**
 * Der Chat des Büro-Assistenten — Spec buero-assistent-chat.md §6.2. Oben die Spur
 * (Fragen, Fundstellen, Rückfragen, Entwürfe, Antworten; älteste zuerst), unten die
 * Eingabe mit «Mail einfügen» für eine Mail, die nicht im Eingang liegt.
 */

interface Props {
  nachrichten: Nachricht[]
  setNachrichten: (f: (alt: Nachricht[]) => Nachricht[]) => void
  mailAn: boolean
  startText: string
  /** Sendet eine Frage; wirft mit Klartext. */
  onFrage: (text: string, mailText: string | null) => Promise<void>
  onNeu: () => void
  onNav: (screen: AdminScreen, id?: string) => void
}

function fehlertext(e: unknown): string {
  if (e instanceof ApiError && e.status === 429) return 'Zu viele Fragen in kurzer Zeit — bitte einen Moment warten.'
  if (e instanceof ApiError && e.status === 0) return 'Keine Antwort — der Assistent hat zu lange gebraucht. Bitte nochmals.'
  return e instanceof Error ? e.message : 'Nicht gesendet — bitte nochmals versuchen.'
}

export default function ChatTab({ nachrichten, setNachrichten, mailAn, startText, onFrage, onNeu, onNav }: Props) {
  const [text, setText] = useState(startText)
  const [mailText, setMailText] = useState('')
  const [mitMail, setMitMail] = useState(false)
  const [sendet, setSendet] = useState(false)
  const [fehler, setFehler] = useState<string | null>(null)
  const ende = useRef<HTMLDivElement>(null)

  useEffect(() => { setText(startText) }, [startText])
  useEffect(() => { ende.current?.scrollIntoView?.({ block: 'end' }) }, [nachrichten.length, sendet])

  async function senden(nachricht: string) {
    const t = nachricht.trim()
    if (!t || sendet) return
    setSendet(true)
    setFehler(null)
    try {
      await onFrage(t, mitMail && mailText.trim() ? mailText : null)
      if (nachricht === text) setText('')
      setMailText('')
      setMitMail(false)
    } catch (e) {
      setFehler(fehlertext(e))
    } finally {
      setSendet(false)
    }
  }

  return (
    <div className="as-chat">
      <div className="as-spur">
        {nachrichten.length === 0 && (
          <div className="as-leer">
            <p>
              Frag in eigenen Worten. Der Assistent sucht {mailAn ? 'in den Mails des Eingangs, ' : ''}bei Kunden,
              Projekten, Offerten und Rechnungen und schlägt eine Antwort vor, die du kopierst. Er sendet nichts.
              Er findet auch doppelte Kunden und Projekte und Veraltetes — geändert wird erst nach deinem Klick.
            </p>
            <div className="as-aktionen">
              {[...BEISPIELE, ...PFLEGE_BEISPIELE].map(b => (
                <button key={b} type="button" className="admin-btn admin-btn-secondary admin-btn-sm" onClick={() => setText(b)}>
                  {b}
                </button>
              ))}
            </div>
          </div>
        )}
        {nachrichten.map(n => {
          if (n.art === 'fundstellen') return <FundstellenKarte key={n.id} nachricht={n} onNav={onNav} />
          if (n.art === 'dubletten') return <DublettenKarte key={n.id} nachricht={n} onNav={onNav} />
          if (n.art === 'datenleichen') return <DatenleichenKarte key={n.id} nachricht={n} onNav={onNav} />
          if (n.art === 'rueckfrage') {
            return <RueckfrageKarte key={n.id} nachricht={n} disabled={sendet} onWahl={o => void senden(o)} />
          }
          if (n.art === 'entwurf') {
            return (
              <EntwurfKarte key={n.id} nachricht={n} onNav={onNav} onWeiter={t => void senden(t)}
                            onGeaendert={neu => setNachrichten(alt => ersetzeNachricht(alt, neu))} />
            )
          }
          return (
            <div key={n.id} className={`as-blase ${n.rolle}`}>
              {n.text}
              {n.rolle === 'nutzer' && (n.daten as { mail_eingefuegt?: boolean }).mail_eingefuegt && (
                <span className="as-muted">+ eingefügte Mail (nicht gespeichert)</span>
              )}
            </div>
          )
        })}
        {sendet && <div className="as-blase assistent as-denkt" role="status">Der Assistent sucht und schreibt…</div>}
        <div ref={ende} />
      </div>

      <div className="as-eingabe">
        {mitMail && (
          <textarea className="admin-form-input" rows={5} maxLength={8000} value={mailText} disabled={sendet}
                    aria-label="Eingefügte Mail" placeholder="Mail hier einfügen — sie geht nur an den Assistenten und wird nicht gespeichert."
                    onChange={e => setMailText(e.target.value)} />
        )}
        <form className="as-senden" onSubmit={e => { e.preventDefault(); void senden(text) }}>
          <textarea className="admin-form-input" rows={2} maxLength={2000} value={text} disabled={sendet}
                    aria-label="Frage an den Assistenten"
                    placeholder="z.B. «Ich möchte Frau Keller wegen der Storen am Seeweg antworten: wir kommen am Donnerstag»"
                    onChange={e => setText(e.target.value)}
                    onKeyDown={e => {
                      if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void senden(text) }
                    }} />
          <button type="submit" className="admin-btn admin-btn-primary" disabled={sendet || !text.trim()}>
            {sendet ? 'Sucht…' : 'Senden'}
          </button>
        </form>
        <div className="as-aktionen">
          <button type="button" className="as-link" onClick={() => setMitMail(m => !m)}>
            {mitMail ? 'Ohne eingefügte Mail' : 'Mail einfügen'}
          </button>
          {nachrichten.length > 0 && <button type="button" className="as-link" onClick={onNeu}>Neues Gespräch</button>}
        </div>
        {fehler && <div className="as-hinweis" role="alert">{fehler}</div>}
      </div>
    </div>
  )
}
