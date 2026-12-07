import { useState } from 'react'
import { ApiError } from '../../api/client'
import { buche, verwirf, waehle, type BelegKarte as Karte, type BelegRueckfrage, type Konto } from '../../api/buchhaltung'
import { holeKreditorDatei } from '../../api/kreditoren'
import { ConfirmDialog } from '../components/ConfirmDialog'
import KreditorProjektWahl from '../einkauf/KreditorProjektWahl'
import type { ToastFn } from '../components/useToast'
import { fmtDate, fmtWaehrung, formatDateTime } from '../utils/format'
import { herkunftLabel, standLabel, zeilenBetrag } from './buchhaltungLogik'
import { entferneKarte, setzeKarte, verlaufNeuLaden } from './useBuchhaltung'

/**
 * Ein Beleg im Chat — Spec buchhaltungs-chat-bexio.md §A4. Was gelesen wurde, der
 * Vorschlag (Zahlungsweg, Konto je Zeile), offene Rückfragen, Hinweise und «Buchen».
 * Korrigiert wird im Chat unten oder direkt hier über die Auswahl; gebucht wird die
 * Fassung, die hier steht (Hash).
 */

interface Props {
  karte: Karte
  aktiv: boolean
  konten: Konto[]
  showToast: ToastFn
  /** Diese Karte als Ziel der nächsten Chat-Nachricht wählen. */
  onAktiv: (id: string) => void
  /** Antwort auf eine Frage der KI — geht als Chat-Nachricht zu diesem Beleg. */
  onFrage: (billId: string, text: string) => void
}

export default function BelegKarte({ karte: k, aktiv, konten, showToast, onAktiv, onFrage }: Props) {
  const [busy, setBusy] = useState<string | null>(null)
  const [fehler, setFehler] = useState<string | null>(null)
  const [verwerfen, setVerwerfen] = useState(false)
  const [allesZeigen, setAllesZeigen] = useState(false)
  const [projektSuche, setProjektSuche] = useState(false)
  const offen = !k.gebucht && k.lese_status !== 'laeuft'

  async function los(name: string, fn: () => Promise<Karte | void>, erfolg?: string) {
    setBusy(name)
    setFehler(null)
    try {
      const neu = await fn()
      if (neu) setzeKarte(neu)
      if (erfolg) showToast(erfolg, 'success')
    } catch (e) {
      setFehler(e instanceof Error ? e.message : 'Das hat nicht geklappt.')
      if (e instanceof ApiError && e.status === 409) void verlaufNeuLaden()
    } finally {
      setBusy(null)
    }
  }

  function antworten(f: BelegRueckfrage, wert: string, label: string) {
    if (f.schluessel === 'frage') onFrage(k.id, label)
    else void los(f.schluessel, () => waehle(k.id, f.schluessel, wert))
  }

  async function oeffnen() {
    try {
      const blob = await holeKreditorDatei(k.id)
      window.open(URL.createObjectURL(blob), '_blank', 'noopener')
    } catch {
      showToast('Der Beleg konnte nicht geöffnet werden.', 'error')
    }
  }

  const kontoOptionen = (aktuell: string | null) =>
    aktuell && !konten.some(x => x.nr === aktuell) ? [{ nr: aktuell, name: '(nicht im Kontenplan)' }, ...konten] : konten
  const faden = allesZeigen ? k.faden : k.faden.slice(-4)
  const darf = offen && busy === null

  return (
    <article className={`bh-karte${aktiv ? ' aktiv' : ''}${k.gebucht ? ' gebucht' : ''}`}
             onClick={() => offen && onAktiv(k.id)} aria-label={`Beleg ${k.lieferant ?? k.file_name ?? ''}`}>
      <header className="bh-karte-kopf">
        <strong>{k.lieferant || k.file_name || 'Beleg'}</strong>
        <span className="bh-muted">{k.beleg_datum ? fmtDate(k.beleg_datum) : ''}</span>
        <span className="bh-betrag">{fmtWaehrung(k.betrag, k.waehrung)}</span>
        <span className={`bh-stand${k.gebucht ? ' ok' : ''}`}>{standLabel(k)}</span>
        {k.beleg_nr && <span className="bh-nr">{k.beleg_nr}</span>}
        <button type="button" className="admin-btn admin-btn-secondary admin-btn-sm"
                onClick={e => { e.stopPropagation(); void oeffnen() }}>
          Beleg
        </button>
      </header>

      {k.lese_status === 'laeuft' && (
        <div className="bh-hinweis" role="status"><span className="admin-spinner" /> Der Beleg wird gelesen…</div>
      )}
      {k.lese_status === 'fehler' && (
        <div className="bh-hinweis warnung">Der Beleg konnte nicht gelesen werden ({k.lese_fehler ?? 'Fehler'}).</div>
      )}

      {k.lese_status !== 'laeuft' && (
        <>
          <div className="bh-zeile">
            <label className="admin-form-label" htmlFor={`bh-zw-${k.id}`}>Zahlungsweg</label>
            <select id={`bh-zw-${k.id}`} className="admin-form-input bh-select" disabled={!darf}
                    value={k.zahlungsweg === 'unklar' ? '' : k.zahlungsweg}
                    onClick={e => e.stopPropagation()}
                    onChange={e => void los('zahlungsweg', () => waehle(k.id, 'zahlungsweg', e.target.value))}>
              {k.zahlungsweg === 'unklar' && <option value="">— bitte wählen —</option>}
              <option value="offen">Rechnung, wird noch bezahlt</option>
              <option value="firmenkonto">Firmenkonto</option>
              <option value="firmenkarte">Firmenkarte</option>
              <option value="inhaber">Privat ausgelegt</option>
              <option value="bar">Bar</option>
            </select>
          </div>

          {k.zeilen.length > 0 && (
            <ul className="bh-zeilen">
              {k.zeilen.map(z => (
                <li key={z.id ?? z.pos} className="bh-pos">
                  <div className="bh-pos-kopf">
                    <span>{z.text || '—'}{z.vat_rate !== null && z.vat_rate !== undefined && <span className="bh-muted"> · {z.vat_rate} %</span>}</span>
                    <span className="bh-zahl">{zeilenBetrag(z)}</span>
                  </div>
                  {(z.projekt || z.bucket !== 'projekt') && (
                    <div className="bh-muted" onClick={e => e.stopPropagation()}>
                      {z.projekt ? `Projekt ${z.projekt}` : z.bucket === 'lager' ? 'Lager' : 'Gemeinkosten'}
                      {darf && !projektSuche && (
                        <>{' · '}<button type="button" className="bh-link" onClick={() => setProjektSuche(true)}>ändern</button></>
                      )}
                    </div>
                  )}
                  <div className="bh-zeile">
                    <select className="admin-form-input bh-select" disabled={!darf} value={z.account_no ?? ''}
                            aria-label={`Konto für ${z.text ?? `Zeile ${z.pos}`}`}
                            onClick={e => e.stopPropagation()}
                            onChange={e => void los('konto', () => waehle(k.id, 'konto', e.target.value, z.pos))}>
                      {!z.account_no && <option value="">— Konto wählen —</option>}
                      {kontoOptionen(z.account_no).map(o => <option key={o.nr} value={o.nr}>{o.nr} {o.name}</option>)}
                    </select>
                    {z.herkunft && <span className={`bh-herkunft ${z.herkunft}`}>{herkunftLabel(z.herkunft)}</span>}
                  </div>
                </li>
              ))}
              {k.privatanteil !== null && k.privatanteil !== undefined && (
                <li className="bh-pos bh-privat">
                  <div className="bh-pos-kopf"><span>Privatanteil — nicht gebucht</span><span className="bh-zahl">{fmtWaehrung(k.privatanteil, '')}</span></div>
                </li>
              )}
            </ul>
          )}

          {projektSuche && (
            <div className="bh-frage" onClick={e => e.stopPropagation()}>
              <div className="bh-frage-text">
                Anderes Projekt{' '}
                <button type="button" className="bh-link" onClick={() => setProjektSuche(false)}>schliessen</button>
              </div>
              <KreditorProjektWahl value={null} kandidaten={[]} sofort disabled={!darf}
                                   onChange={p => {
                                     setProjektSuche(false)
                                     if (p) void los('projekt', () => waehle(k.id, 'projekt', String(p.project_id)))
                                   }} />
            </div>
          )}

          {k.offene_rueckfragen.map(f => (
            <div key={`${f.schluessel}-${f.frage}`} className="bh-frage" onClick={e => e.stopPropagation()}>
              <div className="bh-frage-text">{f.frage}</div>
              <div className="bh-optionen">
                {f.optionen.map(o => (
                  <button key={o.wert} type="button" className="admin-btn admin-btn-secondary admin-btn-sm"
                          disabled={!darf} onClick={() => antworten(f, o.wert, o.label)}>
                    {o.label}
                  </button>
                ))}
                {f.freitext && <span className="bh-muted">… oder unten im Chat antworten</span>}
              </div>
              {f.schluessel === 'projekt' && (
                <KreditorProjektWahl value={null} kandidaten={[]} sofort disabled={!darf}
                                     onChange={p => { if (p) void los('projekt', () => waehle(k.id, 'projekt', String(p.project_id))) }} />
              )}
            </div>
          ))}

          {k.pruefung.length > 0 && (
            <ul className="bh-pruefung">
              {k.pruefung.map((p, i) => <li key={`${p.code}-${i}`} className={p.sperrt ? 'sperrt' : undefined}>{p.text}</li>)}
            </ul>
          )}
        </>
      )}

      {k.faden.length > 0 && (
        <ol className="bh-faden">
          {k.faden.length > faden.length && (
            <li><button type="button" className="bh-link" onClick={e => { e.stopPropagation(); setAllesZeigen(true) }}>
              {k.faden.length - faden.length} ältere Nachrichten
            </button></li>
          )}
          {faden.map(n => (
            <li key={n.id} className={`${n.rolle} ${n.art}`}>
              <span className="bh-faden-meta">
                {n.rolle === 'nutzer' ? n.autor_name ?? 'Büro' : 'Assistent'} · {formatDateTime(n.created_at)}
              </span>
              {n.text}
            </li>
          ))}
        </ol>
      )}

      {k.bexio_hinweis && <div className={`bh-hinweis${k.bexio_status === 'ausgabe' ? ' ok' : ''}`}>{k.bexio_hinweis}</div>}
      {fehler && <div className="bh-hinweis sperre" role="alert">{fehler}</div>}

      {offen && (
        <footer className="bh-aktionen" onClick={e => e.stopPropagation()}>
          <button type="button" className="admin-btn admin-btn-success" disabled={!darf || !k.buchbar}
                  onClick={() => void los('buchen', () => buche(k.id, k.kontierung_hash), 'Gebucht')}>
            {busy === 'buchen' ? 'Wird gebucht…' : 'Buchen'}
          </button>
          <button type="button" className="admin-btn admin-btn-secondary" disabled={!darf}
                  onClick={() => setVerwerfen(true)}>
            Verwerfen
          </button>
        </footer>
      )}
      {k.gebucht && k.gebucht_von_name && (
        <div className="bh-muted bh-fuss">Gebucht von {k.gebucht_von_name}</div>
      )}

      {verwerfen && (
        <ConfirmDialog
          title="Beleg verwerfen?"
          message="Für Dubletten, Irrläufer und Belege, die nicht gebucht werden. Die Datei bleibt erhalten."
          confirmLabel="Verwerfen" busyLabel="Verwerfen…" variant="danger" busy={busy === 'verwerfen'}
          onConfirm={() => void los('verwerfen', async () => { await verwirf(k.id); entferneKarte(k.id) }, 'Verworfen')
            .then(() => setVerwerfen(false))}
          onCancel={() => setVerwerfen(false)}
        />
      )}
    </article>
  )
}
