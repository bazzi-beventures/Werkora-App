import { useState } from 'react'
import {
  getKonten, wissenAendern, wissenAnlegen, wissenLoeschen, type WissenEintrag,
} from '../../api/buchhaltung'
import { queryClient } from '../../shared/queryClient'
import { ConfirmDialog } from '../components/ConfirmDialog'
import type { ToastFn } from '../components/useToast'
import { fmtDate } from '../utils/format'
import { RegelBearbeitenDialog } from './RegelBearbeitenDialog'
import { LEERES_WISSEN, wissenEingabe, type WissenEntwurf } from './buchhaltungLogik'
import { KONTEN_KEY, WISSEN_KEY, useKonten, useWissen } from './useBuchhaltung'

/**
 * Reiter «Regeln» — das Wissen des Assistenten (Spec buchhaltungs-chat-bexio.md §A3).
 * Ein Eintrag ist ein Satz, optional mit Lieferant, Konto und Zahlungsweg. Die KI
 * liest die passenden zu jedem Beleg nach und lehnt sich daran an — sie sind kein
 * fester Treffer. Viele legt der Assistent selbst an (erste Buchung eines
 * Lieferanten, «merk dir …» im Chat); hier sieht man sie, ändert und räumt auf.
 */

const ZAHLUNGSWEGE: { wert: string; label: string }[] = [
  { wert: '', label: '—' },
  { wert: 'firmenkonto', label: 'Firmenkonto' },
  { wert: 'firmenkarte', label: 'Firmenkarte' },
  { wert: 'inhaber', label: 'Privat ausgelegt' },
  { wert: 'bar', label: 'Bar' },
  { wert: 'offen', label: 'Rechnung (offen)' },
]

export default function RegelnTab({ showToast }: { showToast: ToastFn }) {
  const { data: regeln, isError, refetch } = useWissen()
  const kontenQ = useKonten()
  const konten = kontenQ.data?.konten ?? []
  const [entwurf, setEntwurf] = useState<WissenEntwurf>(LEERES_WISSEN)
  const [fehler, setFehler] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [loeschen, setLoeschen] = useState<WissenEintrag | null>(null)
  const [bearbeiten, setBearbeiten] = useState<WissenEintrag | null>(null)

  const neuLaden = () => queryClient.invalidateQueries({ queryKey: WISSEN_KEY })

  async function los(name: string, fn: () => Promise<unknown>, erfolg?: string): Promise<boolean> {
    setBusy(name)
    setFehler(null)
    try {
      await fn()
      if (erfolg) showToast(erfolg, 'success')
      await neuLaden()
      return true
    } catch (e) {
      setFehler(e instanceof Error ? e.message : 'Das hat nicht geklappt.')
      return false
    } finally {
      setBusy(null)
    }
  }

  async function anlegen() {
    const { eingabe, fehler: f } = wissenEingabe(entwurf)
    if (f) { setFehler(f); return }
    if (await los('neu', () => wissenAnlegen(eingabe), 'Gemerkt')) setEntwurf(LEERES_WISSEN)
  }

  async function kontenplanNeu() {
    setBusy('konten')
    try {
      queryClient.setQueryData(KONTEN_KEY, await getKonten(true))
      showToast('Kontenplan aus bexio neu geladen', 'success')
    } catch (e) {
      setFehler(e instanceof Error ? e.message : 'bexio antwortet gerade nicht.')
    } finally {
      setBusy(null)
    }
  }

  const kontoName = (nr: string | null | undefined) => (nr ? `${nr} ${konten.find(k => k.nr === nr)?.name ?? ''}`.trim() : '—')

  return (
    <div className="kred-karte">
      <p className="admin-form-hint" style={{ marginTop: 0, marginBottom: 12 }}>
        Was der Assistent über eure Buchhaltung weiss. Er liest die passenden Einträge zu jedem Beleg nach und
        richtet seinen Vorschlag danach — entschieden wird trotzdem im Chat. Einträge «vom Assistenten» hat er
        selbst angelegt.
      </p>

      <form className="bh-regel-form" onSubmit={e => { e.preventDefault(); void anlegen() }}>
        <div className="admin-form-group bh-breit">
          <label className="admin-form-label" htmlFor="bh-regel-text">Regel in Worten</label>
          <input id="bh-regel-text" className="admin-form-input" value={entwurf.text} maxLength={500}
                 placeholder="z.B. «Swisscom-Abo ist zur Hälfte privat, Konto 6500»"
                 onChange={e => setEntwurf(s => ({ ...s, text: e.target.value }))} />
        </div>
        <div className="admin-form-group">
          <label className="admin-form-label" htmlFor="bh-regel-lieferant">Lieferant (optional)</label>
          <input id="bh-regel-lieferant" className="admin-form-input" value={entwurf.muster_name}
                 onChange={e => setEntwurf(s => ({ ...s, muster_name: e.target.value }))} />
        </div>
        <div className="admin-form-group">
          <label className="admin-form-label" htmlFor="bh-regel-konto">Konto (optional)</label>
          <select id="bh-regel-konto" className="admin-form-input" value={entwurf.konto_no}
                  onChange={e => setEntwurf(s => ({ ...s, konto_no: e.target.value }))}>
            <option value="">—</option>
            {konten.map(k => <option key={k.nr} value={k.nr}>{k.nr} {k.name}</option>)}
          </select>
        </div>
        <div className="admin-form-group">
          <label className="admin-form-label" htmlFor="bh-regel-zw">Zahlungsweg (optional)</label>
          <select id="bh-regel-zw" className="admin-form-input" value={entwurf.zahlungsweg}
                  onChange={e => setEntwurf(s => ({ ...s, zahlungsweg: e.target.value }))}>
            {ZAHLUNGSWEGE.map(z => <option key={z.wert} value={z.wert}>{z.label}</option>)}
          </select>
        </div>
        <button type="submit" className="admin-btn admin-btn-primary" disabled={busy !== null}>
          {busy === 'neu' ? 'Speichern…' : 'Merken'}
        </button>
      </form>

      {fehler && <div className="bh-hinweis sperre" role="alert">{fehler}</div>}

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
            <thead><tr><th>Regel</th><th className="bh-breit-nur">Lieferant</th><th>Konto</th><th className="bh-breit-nur">Zuletzt</th><th /></tr></thead>
            <tbody>
              {regeln.length === 0 ? (
                <tr><td colSpan={5} className="admin-table-empty">Noch nichts gemerkt.</td></tr>
              ) : regeln.map(r => (
                <tr key={r.id} className={r.aktiv ? undefined : 'bh-regel-aus'}>
                  <td>
                    {r.text || r.bezeichnung}
                    {r.quelle === 'assistent' && <span className="bh-herkunft ki">vom Assistenten</span>}
                    {r.zahlungsweg && <div className="bh-muted">{ZAHLUNGSWEGE.find(z => z.wert === r.zahlungsweg)?.label}</div>}
                  </td>
                  <td className="bh-breit-nur">{r.muster_name || '—'}</td>
                  <td>{kontoName(r.konto_no)}</td>
                  <td className="bh-breit-nur">{r.zuletzt_benutzt ? fmtDate(r.zuletzt_benutzt) : '—'}</td>
                  <td style={{ whiteSpace: 'nowrap' }}>
                    <button type="button" className="admin-btn admin-btn-secondary admin-btn-sm" disabled={busy !== null}
                            onClick={() => setBearbeiten(r)}>
                      Bearbeiten
                    </button>{' '}
                    <button type="button" className="admin-btn admin-btn-secondary admin-btn-sm" disabled={busy !== null}
                            onClick={() => void los(r.id, () => wissenAendern(r.id, { aktiv: !r.aktiv }))}>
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

      <div className="bh-fuss">
        <span className="bh-muted">
          Kontenplan: {kontenQ.data?.quelle === 'bexio' ? 'aus bexio' : 'Standardliste (keine bexio-Verbindung)'}
        </span>{' '}
        {kontenQ.data?.quelle === 'bexio' && (
          <button type="button" className="admin-btn admin-btn-secondary admin-btn-sm" disabled={busy !== null}
                  onClick={() => void kontenplanNeu()}>
            {busy === 'konten' ? 'Lädt…' : 'Aus bexio neu laden'}
          </button>
        )}
      </div>

      {bearbeiten && (
        <RegelBearbeitenDialog
          regel={bearbeiten} konten={konten} zahlungswege={ZAHLUNGSWEGE}
          onSave={async eingabe => {
            await wissenAendern(bearbeiten.id, eingabe)
            showToast('Regel gespeichert', 'success')
            await neuLaden()
          }}
          onClose={() => setBearbeiten(null)}
        />
      )}

      {loeschen && (
        <ConfirmDialog
          title="Regel löschen?"
          message={`«${loeschen.text || loeschen.bezeichnung}» — der Assistent lehnt sich danach nicht mehr daran an. Gebuchte Belege bleiben, wie sie sind.`}
          confirmLabel="Löschen" busyLabel="Löschen…" variant="danger" busy={busy === loeschen.id}
          onConfirm={() => void los(loeschen.id, () => wissenLoeschen(loeschen.id), 'Gelöscht').then(() => setLoeschen(null))}
          onCancel={() => setLoeschen(null)}
        />
      )}
    </div>
  )
}
