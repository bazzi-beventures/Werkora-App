import { useState } from 'react'
import {
  beantworten, korrigieren, regelAnlegen, type AssistentRueckfrage, type BelegAssistent,
} from '../../api/belegAssistent'
import type { ToastFn } from '../components/useToast'
import { formatDateTime } from '../utils/format'
import {
  HERKUNFT_TITEL, ZIEL_LABEL, antwortText, betragText, herkunftLabel, zahlungswegLabel,
} from './belegAssistentLogik'
import { setzeAssistent, useBelegAssistent, useKonten } from './useBelegAssistent'
import './belegAssistent.css'

/**
 * Der Assistent am Beleg — Spec buchhaltungs-chat-bexio.md §5.3. Ein Faden, kein
 * freier Chat: er begründet jede Zeile, stellt Rückfragen als Auswahl und nimmt
 * eine Korrektur im Freitext. Ein KI-Konto gilt erst nach einer Wahl (E6); visiert
 * wird oben im Detail, gebunden an den Hash, den diese Ansicht geladen hat (E2).
 */

interface Props {
  billId: string
  /** Darf der Assistent ändern? Nein nach dem Visum und solange das Formular ungespeichert ist. */
  editable: boolean
  /** Warum nicht — steht dann über den Rückfragen. */
  sperrHinweis: string | null
  showToast: ToastFn
  /** Kontierung oder Kopf haben sich geändert: Rechnung neu laden. */
  onGeaendert: () => void
}

export default function KreditorAssistent({ billId, editable, sperrHinweis, showToast, onGeaendert }: Props) {
  const { data, isError, refetch } = useBelegAssistent(billId, true)
  const konten = useKonten(true).data ?? []
  const [busy, setBusy] = useState<string | null>(null)
  const [fehler, setFehler] = useState<string | null>(null)
  const [freitext, setFreitext] = useState<Record<string, string>>({})
  const [korrektur, setKorrektur] = useState('')

  async function los(name: string, fn: () => Promise<BelegAssistent>, erfolg?: string) {
    setBusy(name)
    setFehler(null)
    try {
      setzeAssistent(await fn())
      onGeaendert()
      if (erfolg) showToast(erfolg, 'success')
      return true
    } catch (e) {
      setFehler(e instanceof Error ? e.message : 'Das hat nicht geklappt.')
      return false
    } finally {
      setBusy(null)
    }
  }

  const antworten = (f: AssistentRueckfrage, wert: string) =>
    los(`${f.schluessel}-${f.zeile ?? ''}`, () => beantworten(billId, f.schluessel, wert, f.zeile))

  async function regelMerken() {
    setBusy('regel')
    setFehler(null)
    try {
      const r = await regelAnlegen({ aus_beleg: billId })
      showToast(`Regel «${r.bezeichnung}» gemerkt — nächstes Mal ${r.konto_no}`, 'success')
    } catch (e) {
      setFehler(e instanceof Error ? e.message : 'Regel konnte nicht gespeichert werden.')
    } finally {
      setBusy(null)
    }
  }

  if (isError) {
    return (
      <div className="kred-karte ba-karte" role="alert">
        Der Assistent konnte nicht geladen werden.{' '}
        <button type="button" className="admin-btn admin-btn-secondary admin-btn-sm" onClick={() => void refetch()}>
          Erneut versuchen
        </button>
      </div>
    )
  }
  if (!data) {
    return <div className="kred-karte ba-karte"><div className="admin-loading"><div className="admin-spinner" /> Assistent…</div></div>
  }

  const darf = editable && busy === null
  const fragen = data.offene_rueckfragen
  const hinweise = data.pruefung

  return (
    <div className="kred-karte ba-karte">
      <div className="ba-kopf">
        <div className="admin-section-title" style={{ margin: 0 }}>Assistent</div>
        {data.beleg_nr && <span className="ba-belegnr" title="Werkora-Belegnummer">{data.beleg_nr}</span>}
        {data.bexio_ziel && <span className="ba-ziel">→ {ZIEL_LABEL[data.bexio_ziel] ?? data.bexio_ziel}</span>}
      </div>

      <div className="ba-zeile">
        <label className="admin-form-label" htmlFor={`ba-zw-${billId}`}>Zahlungsweg</label>
        <select id={`ba-zw-${billId}`} className="admin-form-input ba-zahlungsweg" disabled={!darf}
                value={data.zahlungsweg === 'unklar' ? '' : data.zahlungsweg}
                onChange={e => void los('zahlungsweg', () => beantworten(billId, 'zahlungsweg', e.target.value))}>
          {data.zahlungsweg === 'unklar' && <option value="">— bitte wählen —</option>}
          {data.zahlungswege.map(z => <option key={z.wert} value={z.wert}>{z.label}</option>)}
        </select>
        {data.zahlungsweg !== 'unklar' && data.zahlungsweg_quelle && (
          <span className="admin-form-hint" style={{ margin: 0 }}>
            {data.zahlungsweg_quelle === 'hand' ? 'gewählt' : `laut ${data.zahlungsweg_quelle === 'regel' ? 'Regel' : 'Beleg'}`}
          </span>
        )}
        {data.zahlungsweg === 'unklar' && <span className="ba-offen">{zahlungswegLabel(data)}</span>}
      </div>

      {sperrHinweis && <div className="kred-hinweis">{sperrHinweis}</div>}
      {fehler && <div className="kred-hinweis sperre" role="alert">{fehler}</div>}

      {hinweise.length > 0 && (
        <ul className="ba-pruefung">
          {hinweise.map((p, i) => (
            <li key={`${p.code}-${i}`} className={p.sperrt ? 'sperrt' : undefined}>{p.text}</li>
          ))}
        </ul>
      )}

      {fragen.filter(f => f.schluessel !== 'zahlungsweg').map(f => {
        const key = `${f.schluessel}-${f.zeile ?? ''}`
        return (
          <div key={key} className="ba-frage">
            <div className="ba-frage-text">{f.frage}</div>
            <div className="ba-optionen">
              {f.optionen.map(o => (
                <button key={o.wert} type="button" className="admin-btn admin-btn-secondary admin-btn-sm"
                        disabled={!darf} onClick={() => void antworten(f, o.wert)}>
                  {o.label}
                </button>
              ))}
              {f.schluessel === 'konto' && (
                <select className="admin-form-input ba-konto-wahl" disabled={!darf} value=""
                        aria-label={`Anderes Konto für Zeile ${f.zeile}`}
                        onChange={e => { if (e.target.value) void antworten(f, e.target.value) }}>
                  <option value="">anderes Konto…</option>
                  {konten.map(k => <option key={k.nr} value={k.nr}>{k.nr} {k.name}</option>)}
                </select>
              )}
              {f.freitext && (
                <form className="ba-freitext" onSubmit={e => {
                  e.preventDefault()
                  const t = antwortText(freitext[key] ?? '')
                  if (t) void antworten(f, t).then(ok => { if (ok) setFreitext(s => ({ ...s, [key]: '' })) })
                }}>
                  <input className="admin-form-input" value={freitext[key] ?? ''} disabled={!darf}
                         aria-label={f.frage} maxLength={200}
                         onChange={e => setFreitext(s => ({ ...s, [key]: e.target.value }))} />
                  <button type="submit" className="admin-btn admin-btn-primary admin-btn-sm"
                          disabled={!darf || !antwortText(freitext[key] ?? '')}>
                    Antworten
                  </button>
                </form>
              )}
            </div>
          </div>
        )
      })}

      {data.zeilen.length > 0 && (
        <table className="admin-table ba-zeilen">
          <thead>
            <tr><th>#</th><th>Position</th><th className="kred-num">Gebucht</th><th>Konto</th><th>Herkunft</th></tr>
          </thead>
          <tbody>
            {data.zeilen.map(z => (
              <tr key={z.id ?? z.pos}>
                <td>{z.pos}</td>
                <td>{z.text || '—'}</td>
                <td className="kred-num">{betragText(z)}</td>
                <td>{z.account_no ? `${z.account_no} ${z.konto_name}`.trim() : '—'}</td>
                <td>
                  <span className={`ba-herkunft ${z.herkunft ?? ''}`} title={z.herkunft ? HERKUNFT_TITEL[z.herkunft] : undefined}>
                    {herkunftLabel(z.herkunft)}
                  </span>
                </td>
              </tr>
            ))}
            {data.privatanteil !== null && data.privatanteil !== undefined && (
              <tr className="ba-privat">
                <td />
                <td>Privatanteil — nicht gebucht</td>
                <td className="kred-num">{data.privatanteil.toLocaleString('de-CH', { minimumFractionDigits: 2 })}</td>
                <td colSpan={2} />
              </tr>
            )}
          </tbody>
        </table>
      )}

      <form className="ba-korrektur" onSubmit={e => {
        e.preventDefault()
        const t = antwortText(korrektur)
        if (t) void los('korrektur', () => korrigieren(billId, t)).then(ok => { if (ok) setKorrektur('') })
      }}>
        <label className="admin-form-label" htmlFor={`ba-korr-${billId}`}>Korrektur</label>
        <textarea id={`ba-korr-${billId}`} className="admin-form-input" rows={2} maxLength={500}
                  placeholder="z.B. «das ist Werkzeug, nicht Material» oder «gehört zu Projekt 2600515»"
                  value={korrektur} disabled={!darf} onChange={e => setKorrektur(e.target.value)} />
        <div className="ba-optionen">
          <button type="submit" className="admin-btn admin-btn-primary admin-btn-sm" disabled={!darf || !antwortText(korrektur)}>
            {busy === 'korrektur' ? 'Der Assistent prüft…' : 'Korrigieren'}
          </button>
          <button type="button" className="admin-btn admin-btn-secondary admin-btn-sm"
                  disabled={busy !== null || data.zeilen.length === 0 || data.zeilen.some(z => z.wahl_offen)}
                  title="Lieferant, Konto, Zahlungsweg und Anteil dieses Belegs als Regel für die nächsten merken"
                  onClick={() => void regelMerken()}>
            Regel merken
          </button>
        </div>
      </form>

      {data.faden.length > 0 && (
        <details className="ba-faden">
          <summary>Verlauf ({data.faden.length})</summary>
          <ol>
            {data.faden.map(n => (
              <li key={n.id} className={n.rolle}>
                <span className="ba-faden-meta">
                  {n.rolle === 'nutzer' ? n.autor_name ?? 'Büro' : 'Assistent'} · {formatDateTime(n.created_at)}
                </span>
                {n.text}
              </li>
            ))}
          </ol>
        </details>
      )}
    </div>
  )
}
