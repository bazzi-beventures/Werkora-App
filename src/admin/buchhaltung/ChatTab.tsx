import { useEffect, useRef, useState } from 'react'
import { sendeNachricht } from '../../api/buchhaltung'
import type { ToastFn } from '../components/useToast'
import KreditorUpload from '../einkauf/KreditorUpload'
import { fmtWaehrung, formatDateTime } from '../utils/format'
import BelegKarte from './BelegKarte'
import { aktiverBeleg, chatSpur } from './buchhaltungLogik'
import { haengeAllgemeinAn, setzeKarte, useKonten, useVerlauf, verlaufNeuLaden } from './useBuchhaltung'

/**
 * Der Chat des Buchhaltungsassistenten — Spec buchhaltungs-chat-bexio.md §A4.
 * Oben die Spur (Belege als Karten und das Gespräch ohne Beleg, älteste zuerst),
 * unten das Hochladen und die Eingabe. Eine Nachricht geht an den aktiven Beleg —
 * angeklickt oder der jüngste offene —, oder ohne Beleg an den Assistenten
 * («merk dir: Sunrise ist zur Hälfte privat»).
 */

export default function ChatTab({ showToast }: { showToast: ToastFn }) {
  const { data, isError, refetch } = useVerlauf()
  const konten = useKonten().data?.konten ?? []
  const [gewaehlt, setGewaehlt] = useState<string | null>(null)
  const [ohneBeleg, setOhneBeleg] = useState(false)
  const [text, setText] = useState('')
  const [sendet, setSendet] = useState(false)
  const [fehler, setFehler] = useState<string | null>(null)
  const ende = useRef<HTMLDivElement>(null)

  const belege = data?.belege ?? []
  const ziel = ohneBeleg ? null : aktiverBeleg(belege, gewaehlt)
  const anzahl = belege.length + (data?.allgemein.length ?? 0)
  useEffect(() => { ende.current?.scrollIntoView?.({ block: 'end' }) }, [anzahl])

  async function senden(nachricht: string, billId: string | null) {
    const t = nachricht.trim()
    if (!t) return
    setSendet(true)
    setFehler(null)
    try {
      const a = await sendeNachricht(t, billId)
      if (a.beleg) setzeKarte(a.beleg)
      else haengeAllgemeinAn(a.nachrichten)
      if (nachricht === text) setText('')
    } catch (e) {
      setFehler(e instanceof Error ? e.message : 'Nicht gesendet — bitte nochmals versuchen.')
    } finally {
      setSendet(false)
    }
  }

  if (isError) {
    return (
      <div role="alert" className="admin-table-empty">
        Der Chat konnte nicht geladen werden.{' '}
        <button type="button" className="admin-btn admin-btn-secondary admin-btn-sm" onClick={() => void refetch()}>
          Erneut versuchen
        </button>
      </div>
    )
  }
  if (!data) return <div className="admin-loading"><div className="admin-spinner" /> Laden…</div>

  const spur = chatSpur(belege, data.allgemein)

  return (
    <div className="bh-chat">
      {data.bexio.hinweis && <div className="bh-hinweis">{data.bexio.hinweis}</div>}
      <div className="bh-spur">
        {spur.length === 0 && (
          <div className="bh-leer">
            Mit «+ Beleg» unten (oder per Ziehen) eine Rechnung, Quittung, Tank- oder Kassenbeleg hochladen. Der Assistent liest ihn, schlägt Konto
            und Zahlungsweg vor, und du buchst ihn mit einem Klick nach bexio.
          </div>
        )}
        {spur.map(e => e.typ === 'beleg' ? (
          <BelegKarte key={e.karte.id} karte={e.karte} aktiv={!ohneBeleg && ziel?.id === e.karte.id} konten={konten}
                      showToast={showToast} onAktiv={id => { setGewaehlt(id); setOhneBeleg(false) }}
                      onFrage={(id, t) => void senden(t, id)} />
        ) : (
          <div key={e.nachricht.id} className={`bh-blase ${e.nachricht.rolle} ${e.nachricht.art}`}>
            <span className="bh-faden-meta">
              {e.nachricht.rolle === 'nutzer' ? e.nachricht.autor_name ?? 'Büro' : 'Assistent'} · {formatDateTime(e.nachricht.created_at)}
            </span>
            {e.nachricht.text}
          </div>
        ))}
        <div ref={ende} />
      </div>

      <div className="bh-eingabe">
        <div className="bh-ziel">
          {ziel ? (
            <>
              <span>An: <strong>{ziel.lieferant || ziel.file_name || 'Beleg'}</strong> {fmtWaehrung(ziel.betrag, ziel.waehrung)}</span>
              <button type="button" className="bh-link" onClick={() => setOhneBeleg(true)}>ohne Beleg schreiben</button>
            </>
          ) : (
            <span>An den Assistenten (ohne Beleg) — z.B. «merk dir: Sunrise ist zur Hälfte privat»</span>
          )}
        </div>
        <form className="bh-senden" onSubmit={e => { e.preventDefault(); void senden(text, ziel?.id ?? null) }}>
          <KreditorUpload belege kompakt onOpen={id => { setGewaehlt(id); setOhneBeleg(false) }}
                          onUploaded={ids => {
                            void verlaufNeuLaden()
                            if (ids.length) { setGewaehlt(ids[ids.length - 1]); setOhneBeleg(false) }
                            if (ids.length > 1) showToast(`${ids.length} Belege hochgeladen — sie werden gelesen.`, 'success')
                          }} />
          <textarea className="admin-form-input" rows={1} maxLength={1000} value={text} disabled={sendet}
                    aria-label="Nachricht an den Assistenten"
                    placeholder={ziel ? '«das ist Werkzeug» · «privat bezahlt» · «Projekt 2600515»'
                      : 'Frage oder Regel für den Assistenten'}
                    onChange={e => setText(e.target.value)}
                    onKeyDown={e => {
                      if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void senden(text, ziel?.id ?? null) }
                    }} />
          <button type="submit" className="admin-btn admin-btn-primary" disabled={sendet || !text.trim()}>
            {sendet ? 'Denkt…' : 'Senden'}
          </button>
        </form>
        {fehler && <div className="bh-hinweis sperre" role="alert">{fehler}</div>}
      </div>
    </div>
  )
}
