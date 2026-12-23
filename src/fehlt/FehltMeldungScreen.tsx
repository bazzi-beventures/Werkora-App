// «Fehlt etwas?» in der Monteur-App (docs/specs/fehlt-meldung.md §7): ein Textfeld, das man
// auch sprechen kann, freiwillig das Projekt, senden. Darunter die eigenen Meldungen mit
// Stand und Antwort. Ohne Netz ist Senden gesperrt, der Text bleibt stehen (E10).
import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import type { UserInfo } from '../api/auth'
import { apiFetch } from '../api/client'
import {
  MAX_FEHLT_ZEICHEN, getMeineFehltMeldungen, meldeFehlendes, transkribiereFehlt, zieheFehltMeldungZurueck,
  type FehltMeldung,
} from '../api/fehltMeldungen'
import { appendTranscript } from '../api/support'
import { isVoiceRecordingSupported, useVoiceRecorder } from '../chat/useVoiceRecorder'
import type { MonteurProject } from '../shared/projectDetail/types'
import { queryClient } from '../shared/queryClient'
import { useOnline } from '../shared/useOnline'
import './fehltMeldung.css'

const STAND: Record<FehltMeldung['status'], string> = {
  offen: 'Offen', erledigt: 'Erledigt', zurueckgezogen: 'Zurückgezogen',
}

const MIKRO_FEHLER = {
  denied: 'Kein Zugriff aufs Mikrofon. Bitte in den Browser-Einstellungen erlauben.',
  unsupported: 'Dieser Browser kann nicht aufnehmen. Bitte tippen.',
}

function tag(iso: string): string {
  return new Date(iso).toLocaleDateString('de-CH', { day: 'numeric', month: 'numeric', timeZone: 'Europe/Zurich' })
}

function fehlertext(e: unknown): string {
  return e instanceof Error && e.message ? e.message : 'Das hat nicht geklappt. Bitte erneut versuchen.'
}

export default function FehltMeldungScreen({ user, onBack }: { user: UserInfo; onBack: () => void }) {
  const online = useOnline()
  const [text, setText] = useState('')
  const [projekt, setProjekt] = useState('')
  const [busy, setBusy] = useState(false)
  const [wandelt, setWandelt] = useState(false)
  const [fehler, setFehler] = useState('')
  const [gesendet, setGesendet] = useState(false)
  const [mikro] = useState(isVoiceRecordingSupported)

  const key = ['fehlt-meldungen', 'meine', user.authorized_user_id]
  const { data: meine, error } = useQuery({ queryKey: key, queryFn: getMeineFehltMeldungen, enabled: online }, queryClient)
  // Projekte sieht `user_light` nirgends (Server: require_full_user) — dann ohne Auswahl.
  const { data: projekte } = useQuery({
    queryKey: ['fehlt-meldungen', 'projekte', user.authorized_user_id],
    queryFn: () => apiFetch<MonteurProject[]>('/pwa/projects'),
    enabled: online && user.role !== 'user_light',
  }, queryClient)

  const aufnahme = useVoiceRecorder(async blob => {
    setWandelt(true)
    setFehler('')
    try {
      const neu = await transkribiereFehlt(blob)
      if (neu) setText(alt => appendTranscript(alt, neu).slice(0, MAX_FEHLT_ZEICHEN))
      else setFehler('Die Aufnahme war leer. Bitte etwas länger sprechen.')
    } catch {
      setFehler('Die Aufnahme konnte nicht in Text umgewandelt werden. Bitte erneut oder tippen.')
    } finally {
      setWandelt(false)
    }
  }, grund => setFehler(MIKRO_FEHLER[grund]))

  async function mitSperre(tun: () => Promise<void>) {
    setBusy(true)
    setFehler('')
    try {
      await tun()
    } catch (e) {
      setFehler(fehlertext(e))
    } finally {
      setBusy(false)
      void queryClient.invalidateQueries({ queryKey: key })
    }
  }

  const senden = () => mitSperre(async () => {
    await meldeFehlendes(text.trim(), projekt || null)
    setText('')
    setProjekt('')
    setGesendet(true)
  })

  const gesperrt = busy || wandelt || aufnahme.isRecording || !online

  return (
    <div className="app-screen">
      <div className="home-header">
        <div className="home-header-top">
          <div className="home-name">Fehlt etwas?</div>
          <button className="home-theme-btn" onClick={onBack} aria-label="Zurück">←</button>
        </div>
      </div>

      <div className="home-scroll fehlt-inhalt">
        <label className="fehlt-feld">
          Was fehlt?
          <textarea value={text} rows={4} maxLength={MAX_FEHLT_ZEICHEN}
            placeholder="Z.B. Storenmotor XY finde ich nicht in Werkora"
            onChange={e => { setText(e.target.value); setGesendet(false) }} />
        </label>

        {mikro && (aufnahme.isRecording ? (
          <div className="fehlt-reihe">
            <button type="button" className="fehlt-sprechen fehlt-laeuft" onClick={aufnahme.sendRecording}>
              <span aria-live="polite">Aufnahme läuft</span> {aufnahme.seconds} s · Fertig
            </button>
            <button type="button" className="fehlt-klein" onClick={aufnahme.discardRecording}>Verwerfen</button>
          </div>
        ) : (
          <button type="button" className="fehlt-sprechen" disabled={gesperrt}
            onClick={() => { setGesendet(false); void aufnahme.startRecording() }}>
            {wandelt ? 'Wird in Text umgewandelt…' : '🎤 Sprechen'}
          </button>
        ))}

        {!!projekte?.length && (
          <label className="fehlt-feld">
            Projekt (freiwillig)
            <select value={projekt} onChange={e => setProjekt(e.target.value)}>
              <option value="">Kein Projekt</option>
              {projekte.map(p => (
                <option key={p.id} value={p.id}>{[p.project_id_text, p.name].filter(Boolean).join(' ')}</option>
              ))}
            </select>
          </label>
        )}

        <button className="btn-primary" disabled={gesperrt || !text.trim()} onClick={() => void senden()}>
          {busy ? 'Wird gesendet…' : 'Senden'}
        </button>
        {!online && <p className="fehlt-leise">Senden geht nur mit Verbindung. Dein Text bleibt hier stehen.</p>}
        {fehler && <p className="fehlt-fehler" role="alert">{fehler}</p>}
        {gesendet && <p className="fehlt-ok" role="status">Gesendet. Du bekommst Bescheid, sobald es erledigt ist.</p>}

        {error && !meine && <p className="fehlt-leise">Deine Meldungen konnten nicht geladen werden.</p>}
        {!!meine?.length && (
          <section aria-label="Deine Meldungen" className="fehlt-liste">
            <h3>Deine Meldungen</h3>
            {meine.map(m => (
              <article key={m.id} className="fehlt-karte">
                <div className="fehlt-kopf">
                  <span className={`fehlt-stand fehlt-stand-${m.status}`}>{STAND[m.status]}</span>
                  <span className="fehlt-leise">{[m.projekt, tag(m.created_at)].filter(Boolean).join(' · ')}</span>
                </div>
                <div>{m.text}</div>
                {m.antwort && <div className="fehlt-antwort">{m.abgeschlossen_by_name}: {m.antwort}</div>}
                {m.status === 'offen' && (
                  <button type="button" className="fehlt-klein" disabled={busy || !online}
                    onClick={() => void mitSperre(async () => { await zieheFehltMeldungZurueck(m.id) })}>
                    Zurückziehen
                  </button>
                )}
              </article>
            ))}
          </section>
        )}
      </div>
    </div>
  )
}
