// Übergabe oder Rücknahme anlegen (Spec §7 Schritt 1): Person und Fahrzeug wählen, die
// vorgeschlagene Liste durchgehen, bei der Übergabe persönliches Werkzeug aus dem
// Magazin dazunehmen, bei der Rücknahme je Zeile «zurück», «fehlt» oder «defekt».
// Angelegt ist der Vorgang offen; gebucht wird erst, wenn die Person in der App bestätigt
// (§14.3). Kann sie das nicht (kein Konto, Rolle, Beta-Häkchen), warnt der Dialog schon hier.
import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import type { ImUebersicht } from '../../api/admin/indirectMaterials'
import { getUebergabeVorschlag, legeUebergabeAn } from '../../api/admin/indirectMaterialUebergaben'
import type { ImErgebnis, ImPosition, ImUebergabe, ImUebergabeArt } from '../../api/admin/indirectMaterialUebergaben'
import { backdropCloseProps } from '../../shared/backdropClose'
import { queryClient } from '../../shared/queryClient'
import { IM_KEY, fahrzeugName, leerZuNull, menge } from './imModell'
import {
  ART_TEXT, ERGEBNIS_TEXT, QUELLE_TEXT, magazinAuswahl, magazinPosition, zeilenSchluessel, zuAnfrage,
} from './uebergabeModell'

export interface UebergabeStart {
  art: ImUebergabeArt
  vehicleId?: string
  staffId?: string
}

export function UebergabeNeuDialog({ start, uebersicht, onClose, onAngelegt }: {
  start: UebergabeStart
  uebersicht: ImUebersicht
  onClose: () => void
  onAngelegt: (v: ImUebergabe) => void
}) {
  const art = start.art
  const fahrzeugStart = uebersicht.fahrzeuge.find(f => f.id === start.vehicleId)
  const [staffId, setStaffId] = useState(start.staffId ?? (art === 'ruecknahme' ? fahrzeugStart?.staff_id ?? '' : ''))
  const [vehicleId, setVehicleId] = useState(start.vehicleId ?? '')
  const [km, setKm] = useState('')
  const [bemerkung, setBemerkung] = useState('')
  // Eigene Änderungen an der Liste; null = Vorschlag des Servers unverändert.
  const [liste, setListe] = useState<ImPosition[] | null>(null)
  const [magazinWahl, setMagazinWahl] = useState('')
  const [speichert, setSpeichert] = useState(false)
  const [fehler, setFehler] = useState('')

  const vorschlag = useQuery({
    queryKey: [...IM_KEY, 'vorschlag', art, staffId, vehicleId],
    queryFn: () => getUebergabeVorschlag(art, staffId, vehicleId || null),
    enabled: !!staffId,
  }, queryClient)
  const zeilen = liste ?? vorschlag.data ?? []

  const personen = uebersicht.personen.filter(p => p.is_active || p.id === staffId)
  const gewaehlt = uebersicht.personen.find(p => p.id === staffId)
  // Übergabe: aktive Fahrzeuge ohne Person (oder schon dieser). Rücknahme: die der Person.
  const fahrzeuge = uebersicht.fahrzeuge.filter(f => f.id === vehicleId || (art === 'uebergabe'
    ? f.is_active && (!f.staff_id || f.staff_id === staffId)
    : !!staffId && f.staff_id === staffId))
  const magazin = art === 'uebergabe' ? magazinAuswahl(uebersicht.materialien, zeilen) : []

  function wechsle(person: string, fahrzeug: string) {
    setStaffId(person)
    setVehicleId(fahrzeug)
    setListe(null)
  }

  function aendereZeile(schluessel: string, teil: Partial<ImPosition>) {
    setListe(zeilen.map(p => zeilenSchluessel(p) === schluessel ? { ...p, ...teil } : p))
  }

  function nimmAusMagazin() {
    const x = magazin.find(m => m.s.id === magazinWahl)
    if (!x) return
    setListe([...zeilen, magazinPosition(x.s, 1)])
    setMagazinWahl('')
  }

  async function anlegen(e: React.FormEvent) {
    e.preventDefault()
    setFehler('')
    setSpeichert(true)
    try {
      const v = await legeUebergabeAn({
        art, staff_id: staffId, vehicle_id: vehicleId || null,
        km_stand: km.trim() ? Number(km) : null, bemerkung: leerZuNull(bemerkung),
        positionen: zuAnfrage(art, zeilen),
      })
      await queryClient.invalidateQueries({ queryKey: IM_KEY })
      onAngelegt(v)
    } catch (err) {
      setFehler(err instanceof Error ? err.message : 'Anlegen fehlgeschlagen')
    } finally {
      setSpeichert(false)
    }
  }

  const ruecknahme = art === 'ruecknahme'
  return (
    <div className="admin-modal-overlay" {...backdropCloseProps(onClose)}>
      <div className="admin-modal admin-modal-lg" role="dialog" aria-label={ART_TEXT[art]} onClick={e => e.stopPropagation()}>
        <div className="admin-modal-header">
          <div className="admin-modal-title">{ruecknahme ? 'Zurücknehmen' : 'Übergeben'}</div>
          <button className="admin-modal-close" onClick={onClose}>×</button>
        </div>
        <form id="im-uebergabe-form" onSubmit={anlegen} className="admin-modal-body">
          {fehler && <div className="admin-form-error">{fehler}</div>}
          <div className="admin-form-row">
            <div className="admin-form-group">
              <label className="admin-form-label">Person *</label>
              <select className="admin-form-select" aria-label="Person" value={staffId} required
                onChange={e => wechsle(e.target.value, ruecknahme ? '' : vehicleId)}>
                <option value="">— wählen —</option>
                {personen.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
              {gewaehlt && !gewaehlt.kann_bestaetigen && (
                <div className="im-hinweis" role="alert">
                  {gewaehlt.name} sieht Betriebsmaterial in der App nicht und kann nicht bestätigen.
                </div>
              )}
            </div>
            <div className="admin-form-group">
              <label className="admin-form-label">Fahrzeug</label>
              <select className="admin-form-select" aria-label="Fahrzeug" value={vehicleId}
                onChange={e => wechsle(staffId, e.target.value)}>
                <option value="">— ohne Fahrzeug —</option>
                {fahrzeuge.map(f => <option key={f.id} value={f.id}>{fahrzeugName(f)}</option>)}
              </select>
            </div>
          </div>

          <div className="im-block">
            <div className="admin-section-title">{ruecknahme ? 'Was zurückkommt' : 'Was übergeben wird'}</div>
            {!staffId ? (
              <div className="im-leise">Zuerst die Person wählen.</div>
            ) : vorschlag.isLoading && liste === null ? (
              <div className="im-leise">Laden…</div>
            ) : zeilen.length === 0 ? (
              <div className="im-leise">
                {ruecknahme ? 'Weder auf dem Fahrzeug noch bei der Person liegt etwas.' : 'Auf dem Fahrzeug liegt nichts.'}
                {vehicleId ? ' Der Vorgang hält trotzdem fest, wer den Wagen hat.' : ''}
              </div>
            ) : (
              <table className="admin-table im-an-bord">
                <tbody>
                  {zeilen.map(p => {
                    const k = zeilenSchluessel(p)
                    return (
                      <tr key={k}>
                        <td>
                          <strong>{p.bezeichnung}</strong>
                          <div className="im-leise">{[QUELLE_TEXT[p.quelle], p.inventar_nr, p.seriennummer].filter(Boolean).join(' · ')}</div>
                        </td>
                        <td>
                          {p.fuehrung === 'menge' && p.quelle === 'magazin' ? (
                            <input type="number" className="admin-form-input im-menge" aria-label={`Menge ${p.bezeichnung}`}
                              min={0.01} step="any" value={p.menge}
                              onChange={e => aendereZeile(k, { menge: Number(e.target.value) })} />
                          ) : p.fuehrung === 'menge' ? `${menge(p.menge)} ×` : ''}
                        </td>
                        <td className="im-rechts">
                          {ruecknahme ? (
                            <select className="admin-form-select" aria-label={`Ergebnis ${p.bezeichnung}`}
                              value={p.ergebnis ?? 'zurueck'} onChange={e => aendereZeile(k, { ergebnis: e.target.value as ImErgebnis })}>
                              {Object.entries(ERGEBNIS_TEXT).map(([w, t]) => <option key={w} value={w}>{t}</option>)}
                            </select>
                          ) : (
                            <button type="button" className="admin-btn admin-btn-secondary admin-btn-sm"
                              onClick={() => setListe(zeilen.filter(z => zeilenSchluessel(z) !== k))}>Entfernen</button>
                          )}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            )}
            {art === 'uebergabe' && staffId && magazin.length > 0 && (
              <div className="im-magazin-wahl">
                <select className="admin-form-select" aria-label="Aus dem Magazin" value={magazinWahl}
                  onChange={e => setMagazinWahl(e.target.value)}>
                  <option value="">Persönliches Werkzeug aus dem Magazin…</option>
                  {magazin.map(({ s, verfuegbar }) => (
                    <option key={s.id} value={s.id}>
                      {s.bezeichnung}{s.inventar_nr ? ` (${s.inventar_nr})` : ''}{s.fuehrung === 'menge' ? ` · ${menge(verfuegbar)} da` : ''}
                    </option>
                  ))}
                </select>
                <button type="button" className="admin-btn admin-btn-secondary" disabled={!magazinWahl} onClick={nimmAusMagazin}>Hinzufügen</button>
              </div>
            )}
          </div>

          <div className="admin-form-row">
            <div className="admin-form-group">
              <label className="admin-form-label">Kilometerstand</label>
              <input type="number" className="admin-form-input" min={0} step={1} value={km} disabled={!vehicleId}
                onChange={e => setKm(e.target.value)} />
            </div>
            <div className="admin-form-group">
              <label className="admin-form-label">Bemerkung (Zustand, Schäden)</label>
              <input className="admin-form-input" maxLength={2000} value={bemerkung} onChange={e => setBemerkung(e.target.value)} />
            </div>
          </div>
          <div className="im-leise">
            Angelegt ist der Vorgang offen, und die Person bekommt ihn in der App zum Bestätigen.
            Gebucht wird, sobald sie bestätigt hat (oder ihr ihn ohne Bestätigung abschliesst).
          </div>
        </form>
        <div className="admin-modal-footer">
          <button className="admin-btn admin-btn-secondary" onClick={onClose}>Abbrechen</button>
          <button className="admin-btn admin-btn-primary" type="submit" form="im-uebergabe-form"
            disabled={speichert || !staffId || (!vehicleId && zeilen.length === 0)}>
            {speichert ? 'Anlegen…' : 'Anlegen'}
          </button>
        </div>
      </div>
    </div>
  )
}
