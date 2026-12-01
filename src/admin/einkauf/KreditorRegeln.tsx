import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import {
  listRegeln, regelAendern, regelAnlegen, regelLoeschen, type KontierungsRegel,
} from '../../api/belegAssistent'
import { queryClient } from '../../shared/queryClient'
import { ConfirmDialog } from '../components/ConfirmDialog'
import type { ToastFn } from '../components/useToast'
import { fmtDate } from '../utils/format'
import { LEERE_REGEL, regelEingabe, type RegelEntwurf } from './belegAssistentLogik'
import { useKonten } from './useBelegAssistent'
import './belegAssistent.css'

/**
 * Regelliste des Beleg-Assistenten — Spec buchhaltungs-chat-bexio.md E9, §7.3.
 * «Lieferant → Konto» (optional mit Stichwort, Zahlungsweg, Geschäftsanteil). Eine
 * Regel macht das Konto vorschlagsfest; visiert wird trotzdem jeder Beleg.
 */

const REGELN_KEY = ['kreditoren', 'regeln'] as const
const ZAHLUNGSWEGE: { wert: string; label: string }[] = [
  { wert: '', label: '— wie auf dem Beleg —' },
  { wert: 'firmenkonto', label: 'Firmenkonto' },
  { wert: 'firmenkarte', label: 'Firmenkarte' },
  { wert: 'inhaber', label: 'Privat ausgelegt' },
  { wert: 'bar', label: 'Bar' },
  { wert: 'offen', label: 'Rechnung (offen)' },
]

export default function KreditorRegeln({ showToast }: { showToast: ToastFn }) {
  const { data: regeln, isError, refetch } = useQuery({ queryKey: REGELN_KEY, queryFn: listRegeln }, queryClient)
  const konten = useKonten(true).data ?? []
  const [entwurf, setEntwurf] = useState<RegelEntwurf>(LEERE_REGEL)
  const [fehler, setFehler] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [loeschen, setLoeschen] = useState<KontierungsRegel | null>(null)

  const neuLaden = () => queryClient.invalidateQueries({ queryKey: REGELN_KEY })

  async function anlegen() {
    const { eingabe, fehler: f } = regelEingabe(entwurf)
    if (f.length) { setFehler(f.join(' · ')); return }
    setBusy('neu')
    setFehler(null)
    try {
      const r = await regelAnlegen(eingabe)
      setEntwurf(LEERE_REGEL)
      showToast(`Regel «${r.bezeichnung}» angelegt`, 'success')
      await neuLaden()
    } catch (e) {
      setFehler(e instanceof Error ? e.message : 'Anlegen fehlgeschlagen')
    } finally {
      setBusy(null)
    }
  }

  async function umschalten(r: KontierungsRegel) {
    setBusy(r.id)
    try {
      await regelAendern(r.id, { aktiv: !r.aktiv })
      await neuLaden()
    } catch (e) {
      setFehler(e instanceof Error ? e.message : 'Ändern fehlgeschlagen')
    } finally {
      setBusy(null)
    }
  }

  async function weg(r: KontierungsRegel) {
    setBusy(r.id)
    try {
      await regelLoeschen(r.id)
      setLoeschen(null)
      showToast('Regel gelöscht', 'success')
      await neuLaden()
    } catch (e) {
      setLoeschen(null)
      setFehler(e instanceof Error ? e.message : 'Löschen fehlgeschlagen')
    } finally {
      setBusy(null)
    }
  }

  const feld = (k: keyof RegelEntwurf, label: string, placeholder = '') => (
    <div className="admin-form-group">
      <label className="admin-form-label" htmlFor={`regel-${k}`}>{label}</label>
      <input id={`regel-${k}`} className="admin-form-input" value={entwurf[k]} placeholder={placeholder}
             onChange={e => setEntwurf(s => ({ ...s, [k]: e.target.value }))} />
    </div>
  )

  return (
    <div className="kred-karte">
      <div className="admin-section-title">Kontierungsregeln</div>
      <p className="admin-form-hint">
        Eine Regel schlägt für einen Lieferanten immer dasselbe Konto vor — ohne KI und ohne Rückfrage zum Konto.
        Am schnellsten entsteht sie mit «Regel merken» an einem Beleg.
      </p>

      <form className="ba-regeln-form" onSubmit={e => { e.preventDefault(); void anlegen() }}>
        {feld('muster_name', 'Lieferant', 'z.B. Coop Pronto')}
        {feld('muster_uid', 'UID (optional)', 'CHE-123.456.789')}
        {feld('muster_text', 'Stichwort (optional)', 'z.B. Diesel')}
        <div className="admin-form-group">
          <label className="admin-form-label" htmlFor="regel-konto">Konto</label>
          <select id="regel-konto" className="admin-form-input" value={entwurf.konto_no}
                  onChange={e => setEntwurf(s => ({ ...s, konto_no: e.target.value }))}>
            <option value="">— wählen —</option>
            {konten.map(k => <option key={k.nr} value={k.nr}>{k.nr} {k.name}</option>)}
          </select>
        </div>
        <div className="admin-form-group">
          <label className="admin-form-label" htmlFor="regel-zw">Zahlungsweg</label>
          <select id="regel-zw" className="admin-form-input" value={entwurf.zahlungsweg}
                  onChange={e => setEntwurf(s => ({ ...s, zahlungsweg: e.target.value }))}>
            {ZAHLUNGSWEGE.map(z => <option key={z.wert} value={z.wert}>{z.label}</option>)}
          </select>
        </div>
        {feld('anteil_prozent', 'Geschäftsanteil % (optional)', '100')}
        {feld('bezeichnung', 'Bezeichnung (optional)')}
        <button type="submit" className="admin-btn admin-btn-primary" disabled={busy !== null}>
          {busy === 'neu' ? 'Anlegen…' : 'Regel anlegen'}
        </button>
      </form>

      {fehler && <div className="kred-hinweis sperre" role="alert">{fehler}</div>}

      {isError && (
        <div role="alert" className="admin-table-empty">
          Die Regeln konnten nicht geladen werden.{' '}
          <button type="button" className="admin-btn admin-btn-secondary admin-btn-sm" onClick={() => void refetch()}>
            Erneut versuchen
          </button>
        </div>
      )}
      {!regeln && !isError && <div className="admin-loading"><div className="admin-spinner" /> Laden…</div>}
      {regeln && (
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr><th>Regel</th><th>Lieferant</th><th>Konto</th><th>Zahlungsweg</th><th>Anteil</th><th>Zuletzt</th><th /></tr>
            </thead>
            <tbody>
              {regeln.length === 0 ? (
                <tr><td colSpan={7} className="admin-table-empty">Noch keine Regel.</td></tr>
              ) : regeln.map(r => (
                <tr key={r.id} className={r.aktiv ? undefined : 'ba-regel-aus'}>
                  <td>
                    <strong>{r.bezeichnung}</strong>
                    {r.muster_text && <div className="admin-form-hint" style={{ margin: 0 }}>nur mit «{r.muster_text}»</div>}
                  </td>
                  <td>{[r.muster_name, r.muster_uid].filter(Boolean).join(' · ') || '—'}</td>
                  <td>{r.konto_no} {konten.find(k => k.nr === r.konto_no)?.name ?? ''}</td>
                  <td>{ZAHLUNGSWEGE.find(z => z.wert === (r.zahlungsweg ?? ''))?.label ?? r.zahlungsweg}</td>
                  <td>{r.anteil_prozent ? `${r.anteil_prozent} %` : '100 %'}</td>
                  <td>{r.zuletzt_benutzt ? fmtDate(r.zuletzt_benutzt) : '—'}</td>
                  <td style={{ whiteSpace: 'nowrap' }}>
                    <button type="button" className="admin-btn admin-btn-secondary admin-btn-sm" disabled={busy !== null}
                            onClick={() => void umschalten(r)}>
                      {r.aktiv ? 'Pausieren' : 'Aktivieren'}
                    </button>{' '}
                    <button type="button" className="admin-btn admin-btn-danger admin-btn-sm" disabled={busy !== null}
                            onClick={() => setLoeschen(r)}>
                      Löschen
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {loeschen && (
        <ConfirmDialog
          title="Regel löschen?"
          message={`«${loeschen.bezeichnung}» schlägt danach nichts mehr vor. Schon kontierte Belege behalten ihr Konto.`}
          confirmLabel="Löschen"
          busyLabel="Löschen…"
          variant="danger"
          busy={busy === loeschen.id}
          onConfirm={() => void weg(loeschen)}
          onCancel={() => setLoeschen(null)}
        />
      )}
    </div>
  )
}
