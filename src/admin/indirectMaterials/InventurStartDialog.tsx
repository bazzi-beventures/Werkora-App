// Inventur starten (Spec §9): Ort wählen (Fahrzeug, Person oder Magazin) und wer zählt —
// die verantwortliche Person (sie bekommt eine Push und füllt in der App aus) oder das
// Büro selbst. Die Soll-Liste ist der Bestand am Ort in diesem Augenblick.
import { useState } from 'react'
import type { FormEvent } from 'react'
import { starteInventur } from '../../api/admin/indirectMaterialInventuren'
import type { ImInventurDetail } from '../../api/admin/indirectMaterialInventuren'
import type { ImUebersicht } from '../../api/admin/indirectMaterials'
import { backdropCloseProps } from '../../shared/backdropClose'
import { queryClient } from '../../shared/queryClient'
import { IM_KEY, fahrzeugName, leerZuNull, ortAusWert, ortWert } from './imModell'
import { vorschlagZaehler } from './inventurBueroModell'

export function InventurStartDialog({ uebersicht, startOrt, onClose, onGestartet }: {
  uebersicht: ImUebersicht
  startOrt?: string
  onClose: () => void
  onGestartet: (d: ImInventurDetail) => void
}) {
  const [ort, setOrt] = useState(startOrt ?? '')
  const [zaehler, setZaehler] = useState(startOrt ? vorschlagZaehler(startOrt, uebersicht) : '')
  const [notiz, setNotiz] = useState('')
  const [speichert, setSpeichert] = useState(false)
  const [fehler, setFehler] = useState('')
  const fahrzeuge = uebersicht.fahrzeuge.filter(f => f.is_active)
  const personen = uebersicht.personen.filter(p => p.is_active)

  async function starten(e: FormEvent) {
    e.preventDefault()
    if (!ort) return
    setSpeichert(true)
    setFehler('')
    try {
      const { art, id } = ortAusWert(ort)
      const d = await starteInventur({ ort_art: art, ort_id: id, assigned_staff_id: zaehler || null, notiz: leerZuNull(notiz) })
      await queryClient.invalidateQueries({ queryKey: IM_KEY })
      onGestartet(d)
    } catch (err) {
      setFehler(err instanceof Error ? err.message : 'Starten fehlgeschlagen')
    } finally {
      setSpeichert(false)
    }
  }

  return (
    <div className="admin-modal-overlay" {...backdropCloseProps(() => { if (!speichert) onClose() })}>
      <div className="admin-modal" role="dialog" aria-label="Inventur starten" onClick={e => e.stopPropagation()}>
        <div className="admin-modal-header">
          <div className="admin-modal-title">Inventur starten</div>
          <button className="admin-modal-close" onClick={onClose}>×</button>
        </div>
        <form id="im-inventur-form" className="admin-modal-body" onSubmit={e => void starten(e)}>
          {fehler && <div className="admin-form-error">{fehler}</div>}
          <div className="admin-form-group">
            <label className="admin-form-label" htmlFor="im-inv-ort">Ort *</label>
            <select id="im-inv-ort" className="admin-form-select" value={ort}
              onChange={e => { setOrt(e.target.value); setZaehler(vorschlagZaehler(e.target.value, uebersicht)) }}>
              <option value="">Bitte wählen…</option>
              <optgroup label="Fahrzeuge">
                {fahrzeuge.map(f => <option key={f.id} value={ortWert('fahrzeug', f.id)}>{fahrzeugName(f)}</option>)}
              </optgroup>
              <optgroup label="Personen">
                {personen.map(p => <option key={p.id} value={ortWert('person', p.id)}>{p.name}</option>)}
              </optgroup>
              <option value={ortWert('magazin', null)}>Magazin</option>
            </select>
          </div>
          <div className="admin-form-group">
            <label className="admin-form-label" htmlFor="im-inv-wer">Wer zählt</label>
            <select id="im-inv-wer" className="admin-form-select" value={zaehler} onChange={e => setZaehler(e.target.value)}>
              <option value="">Büro (hier ausfüllen)</option>
              {personen.map(p => <option key={p.id} value={p.id}>{p.name} (in der App)</option>)}
            </select>
          </div>
          <div className="admin-form-group">
            <label className="admin-form-label" htmlFor="im-inv-notiz">Hinweis an die Person</label>
            <input id="im-inv-notiz" className="admin-form-input" maxLength={500} value={notiz} onChange={e => setNotiz(e.target.value)} />
          </div>
          <div className="im-leise">
            Die Soll-Liste ist der Bestand am Ort jetzt. Einreichen ändert nichts; gebucht wird erst,
            wenn das Büro je Abweichung entschieden und die Inventur abgeschlossen hat.
          </div>
        </form>
        <div className="admin-modal-footer">
          <button className="admin-btn admin-btn-secondary" onClick={onClose}>Abbrechen</button>
          <button className="admin-btn admin-btn-primary" type="submit" form="im-inventur-form" disabled={speichert || !ort}>
            {speichert ? 'Starten…' : 'Starten'}
          </button>
        </div>
      </div>
    </div>
  )
}
