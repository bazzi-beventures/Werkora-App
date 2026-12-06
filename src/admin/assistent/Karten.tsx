import { useState } from 'react'
import { aendereEntwurf, type Nachricht } from '../../api/assistent'
import { mailtoLink } from '../eingang/mailEingang'
import type { AdminScreen } from '../useAdminNav'
import { TYP_LABEL, datumKurz, entwurfVon, optionenVon, trefferVon, zielVon } from './assistentLogik'

/**
 * Die Karten im Chat des Büro-Assistenten — docs/specs/buero-assistent-chat.md §6.3.
 * Fundstellen (mit Sprung in die Maske), Rückfrage (Knöpfe statt Freitext) und der
 * Antwort-Entwurf (kopieren oder im Mailprogramm öffnen — Werkora sendet nichts).
 */

type Nav = (screen: AdminScreen, id?: string) => void

export function FundstellenKarte({ nachricht, onNav }: { nachricht: Nachricht; onNav: Nav }) {
  const treffer = trefferVon(nachricht)
  if (treffer.length === 0) return null
  return (
    <div className="as-karte">
      <div className="as-karte-titel">Gefunden</div>
      <ul className="as-fundstellen">
        {treffer.map(t => {
          const ziel = zielVon(t)
          return (
            <li key={`${t.typ}:${t.id}`}>
              <span className="as-typ">{TYP_LABEL[t.typ]}</span>
              <button type="button" className="as-link" onClick={() => onNav(ziel.screen, ziel.id)}>{t.titel}</button>
              {t.datum && <span className="as-muted">{datumKurz(t.datum)}</span>}
              {t.zeile && <span className="as-muted">{t.zeile}</span>}
            </li>
          )
        })}
      </ul>
    </div>
  )
}

export function RueckfrageKarte({ nachricht, disabled, onWahl }: {
  nachricht: Nachricht; disabled: boolean; onWahl: (text: string) => void
}) {
  return (
    <div className="as-karte">
      <div>{nachricht.text}</div>
      <div className="as-aktionen">
        {optionenVon(nachricht).map(o => (
          <button key={o} type="button" className="admin-btn admin-btn-secondary admin-btn-sm" disabled={disabled}
                  onClick={() => onWahl(o)}>{o}</button>
        ))}
      </div>
    </div>
  )
}

export function EntwurfKarte({ nachricht, onNav, onGeaendert, onWeiter }: {
  nachricht: Nachricht
  onNav: Nav
  onGeaendert: (n: Nachricht) => void
  /** «Kürzer», «Förmlicher» … — eine neue Frage an den Assistenten. */
  onWeiter: (text: string) => void
}) {
  const e = entwurfVon(nachricht)
  const [betreff, setBetreff] = useState(e.betreff)
  const [text, setText] = useState(e.text)
  const [meldung, setMeldung] = useState<string | null>(null)
  const mailto = e.an ? mailtoLink(e.an, betreff, text) : null

  async function speichern(aenderung: { betreff?: string; text?: string; erledigt?: boolean }) {
    try {
      onGeaendert(await aendereEntwurf(nachricht.id, aenderung))
    } catch {
      setMeldung('Änderung nicht gespeichert — der Text in der Karte gilt trotzdem zum Kopieren.')
    }
  }

  async function kopieren() {
    try {
      await navigator.clipboard.writeText(text)
      setMeldung('Text kopiert — im Mailprogramm auf die Mail antworten und einfügen.')
    } catch {
      setMeldung('Kopieren ging nicht — bitte den Text markieren und kopieren.')
    }
  }

  return (
    <div className={`as-karte as-entwurf${e.erledigt ? ' erledigt' : ''}`}>
      <div className="as-karte-titel">Antwort-Entwurf{e.erledigt ? ' · erledigt' : ''}</div>
      <dl className="as-werte">
        <div><dt>An:</dt><dd>{e.an ?? '—'}{e.an_herkunft && <span className="as-muted"> ({e.an_herkunft})</span>}</dd></div>
      </dl>
      <label className="as-feld">
        <span>Betreff</span>
        <input className="admin-form-input" value={betreff} maxLength={160} onChange={ev => setBetreff(ev.target.value)}
               onBlur={() => { if (betreff !== e.betreff) void speichern({ betreff }) }} />
      </label>
      <label className="as-feld">
        <span>Text</span>
        <textarea className="admin-form-input" rows={Math.min(16, Math.max(6, text.split('\n').length + 1))}
                  value={text} maxLength={4000} onChange={ev => setText(ev.target.value)}
                  onBlur={() => { if (text !== e.text && text.trim()) void speichern({ text }) }} />
      </label>
      {e.hinweise.map(h => <div key={h} className="as-hinweis">{h}</div>)}
      {e.quellen.length > 0 && (
        <div className="as-quellen">
          Grundlage:{' '}
          {e.quellen.map((q, i) => {
            const ziel = zielVon(q)
            return (
              <span key={`${q.typ}:${q.id}`}>
                {i > 0 && ', '}
                <button type="button" className="as-link" onClick={() => onNav(ziel.screen, ziel.id)}>
                  {TYP_LABEL[q.typ]} {q.titel}
                </button>
              </span>
            )
          })}
        </div>
      )}
      <div className="as-aktionen">
        <button type="button" className="admin-btn admin-btn-primary admin-btn-sm" onClick={() => void kopieren()}>
          Text kopieren
        </button>
        {mailto && (
          <a className="admin-btn admin-btn-secondary admin-btn-sm" href={mailto}>Im Mailprogramm öffnen</a>
        )}
        <button type="button" className="admin-btn admin-btn-secondary admin-btn-sm" onClick={() => onWeiter('Bitte kürzer.')}>
          Kürzer
        </button>
        <button type="button" className="admin-btn admin-btn-secondary admin-btn-sm" onClick={() => onWeiter('Bitte förmlicher.')}>
          Förmlicher
        </button>
        <button type="button" className="admin-btn admin-btn-secondary admin-btn-sm"
                onClick={() => void speichern({ erledigt: !e.erledigt })}>
          {e.erledigt ? 'Wieder offen' : 'Erledigt'}
        </button>
      </div>
      {meldung && <div className="as-muted" role="status">{meldung}</div>}
    </div>
  )
}
