// «Übernehmen…» und «Erledigen…» einer Meldung (Spec §14.5). Die Nachricht liest die
// Person in der App, darum heisst das Feld «Nachricht an {Name}». Eine Meldung bucht
// nichts ausser dem Zustand eines Einzelstücks; Umbuchen, Ausscheiden und Ersatz macht
// das Büro im Stammsatz, der Link führt dorthin.
import { useState } from 'react'
import { erledigeMeldung, uebernehmeMeldung } from '../../api/admin/indirectMaterialMeldungen'
import type { ImMeldung, ImMeldungErgebnis } from '../../api/admin/indirectMaterialMeldungen'
import type { ImFahrzeug, ImStammsatz } from '../../api/admin/indirectMaterials'
import { backdropCloseProps } from '../../shared/backdropClose'
import { queryClient } from '../../shared/queryClient'
import { IM_KEY, ZUSTAENDE, standortText } from './imModell'
import { ERGEBNIS_TEXT, MELDUNG_ART_TEXT, ergebnisVorschlag } from './meldungModell'

export type MeldungSchritt = 'uebernehmen' | 'erledigen'

export function MeldungSchrittDialog({ meldung: m, schritt, stammsatz, fahrzeug, onStammsatz, onClose }: {
  meldung: ImMeldung
  schritt: MeldungSchritt
  /** Der Gegenstand, falls die Meldung einen hat. */
  stammsatz?: ImStammsatz
  /** Das Fahrzeug, falls die Meldung eines betrifft. */
  fahrzeug?: ImFahrzeug
  /** Sprung in den Stammsatz unter «Material / Lager». */
  onStammsatz: () => void
  onClose: () => void
}) {
  const [notiz, setNotiz] = useState('')
  const [ergebnis, setErgebnis] = useState<ImMeldungErgebnis>(ergebnisVorschlag(m.art))
  const [busy, setBusy] = useState(false)
  const [fehler, setFehler] = useState('')
  const erledigen = schritt === 'erledigen'
  const name = m.staff_name ?? 'die Person'

  async function senden() {
    setBusy(true)
    setFehler('')
    try {
      const text = notiz.trim() || null
      if (erledigen) await erledigeMeldung(m.id, ergebnis, text)
      else await uebernehmeMeldung(m.id, text)
      await queryClient.invalidateQueries({ queryKey: IM_KEY })
      onClose()
    } catch (e) {
      setFehler(e instanceof Error ? e.message : 'Das hat nicht geklappt.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="admin-modal-overlay" {...backdropCloseProps(() => { if (!busy) onClose() })}>
      <div className="admin-modal" role="dialog" aria-label={erledigen ? 'Meldung erledigen' : 'Meldung übernehmen'}
        onClick={e => e.stopPropagation()}>
        <div className="admin-modal-header">
          <div className="admin-modal-title">{erledigen ? 'Erledigen' : 'Übernehmen'} · {m.bezeichnung}</div>
          <button className="admin-modal-close" onClick={onClose}>×</button>
        </div>
        <div className="admin-modal-body">
          {fehler && <div className="admin-form-error">{fehler}</div>}
          <dl className="im-angaben">
            <dt>Meldung</dt><dd>{MELDUNG_ART_TEXT[m.art]}{m.text ? `: ${m.text}` : ''}</dd>
            <dt>Von</dt><dd>{m.staff_name ?? '—'}</dd>
            {stammsatz && <><dt>Standort</dt><dd>{standortText(stammsatz)}</dd></>}
            {stammsatz && <><dt>Zustand</dt><dd>{stammsatz.zustand ? ZUSTAENDE[stammsatz.zustand] : '—'}</dd></>}
            {fahrzeug && <><dt>Verantwortlich</dt><dd>{fahrzeug.staff_name ?? 'Pool'}</dd></>}
          </dl>
          {(stammsatz || fahrzeug) && (
            <button type="button" className="im-link" onClick={onStammsatz}>
              {stammsatz ? 'Werkzeug öffnen (umbuchen, ausscheiden) →' : 'Fahrzeug öffnen →'}
            </button>
          )}
          {erledigen && (
            <div className="admin-form-group im-block">
              <label className="admin-form-label" htmlFor="im-ergebnis">Ergebnis *</label>
              <select id="im-ergebnis" className="admin-form-select" value={ergebnis}
                onChange={e => setErgebnis(e.target.value as ImMeldungErgebnis)}>
                {(Object.keys(ERGEBNIS_TEXT) as ImMeldungErgebnis[]).map(k => <option key={k} value={k}>{ERGEBNIS_TEXT[k]}</option>)}
              </select>
            </div>
          )}
          <div className="admin-form-group im-block">
            <label className="admin-form-label" htmlFor="im-nachricht">Nachricht an {name}</label>
            <textarea id="im-nachricht" className="admin-form-input" rows={3} maxLength={2000} value={notiz}
              placeholder={erledigen ? 'z.B. Ersatzgerät liegt im Magazin bereit.' : 'z.B. Wir schauen es uns morgen an.'}
              onChange={e => setNotiz(e.target.value)} />
            <div className="im-leise">Freiwillig. {name} liest sie in der App unter «Meine Meldungen».</div>
          </div>
          {stammsatz?.fuehrung === 'einzeln' && (m.art === 'defekt' || m.art === 'mangel') && (
            <div className="im-leise">
              {erledigen
                ? 'Mit «Repariert» oder «Kein Mangel festgestellt» steht das Stück wieder auf «In Ordnung».'
                : 'Das Stück steht danach auf «Defekt».'}
            </div>
          )}
        </div>
        <div className="admin-modal-footer">
          <button className="admin-btn admin-btn-secondary" disabled={busy} onClick={onClose}>Abbrechen</button>
          <button className="admin-btn admin-btn-primary" disabled={busy} onClick={() => void senden()}>
            {busy ? 'Speichern…' : erledigen ? 'Erledigen' : 'Übernehmen'}
          </button>
        </div>
      </div>
    </div>
  )
}
