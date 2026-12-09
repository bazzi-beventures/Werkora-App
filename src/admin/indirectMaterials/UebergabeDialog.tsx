// Ein Vorgang (Spec §7): die eingefrorene Liste und, solange er offen ist, die drei Wege
// zum Abschluss — Unterschrift vor Ort, unterschriebenes Blatt hochladen, ohne
// Bestätigung mit Grund. Mit dem Abschluss bucht der Server und legt das Protokoll ab.
// Die Bestätigung «in der App» kommt mit Phase 3.
import { useState } from 'react'
import {
  bestaetigeVorOrt, ladePapierHoch, schliesseOhneBestaetigungAb, storniereUebergabe,
  uebergabeProtokollUrl, uebergabeScanUrl,
} from '../../api/admin/indirectMaterialUebergaben'
import type { ImUebergabe } from '../../api/admin/indirectMaterialUebergaben'
import { backdropCloseProps } from '../../shared/backdropClose'
import { queryClient } from '../../shared/queryClient'
import { UnterschriftFeld } from '../../shared/UnterschriftFeld'
import { IM_KEY, datumZeit, menge } from './imModell'
import { ART_TEXT, BESTAETIGUNG, ERGEBNIS_TEXT, QUELLE_TEXT, abschlussText, zeilenSchluessel } from './uebergabeModell'

type Weg = 'vor_ort' | 'papier' | 'ohne'

const WEGE: Record<Weg, string> = { vor_ort: 'Vor Ort unterschreiben', papier: 'Papier', ohne: 'Ohne Bestätigung' }

export function UebergabeDialog({ vorgang, onClose }: { vorgang: ImUebergabe; onClose: () => void }) {
  const [v, setV] = useState(vorgang)
  const [weg, setWeg] = useState<Weg>('vor_ort')
  const [unterschrift, setUnterschrift] = useState<string | null>(null)
  const [name, setName] = useState(vorgang.staff_name)
  const [scan, setScan] = useState<File | null>(null)
  const [grund, setGrund] = useState('')
  const [stornoFrage, setStornoFrage] = useState(false)
  const [busy, setBusy] = useState(false)
  const [fehler, setFehler] = useState('')
  const offen = v.status === 'offen'
  const ruecknahme = v.art === 'ruecknahme'

  async function ausfuehren(aktion: () => Promise<ImUebergabe>) {
    setBusy(true)
    setFehler('')
    try {
      setV(await aktion())
      setStornoFrage(false)
      await queryClient.invalidateQueries({ queryKey: IM_KEY })
    } catch (err) {
      setFehler(err instanceof Error ? err.message : 'Das hat nicht geklappt.')
    } finally {
      setBusy(false)
    }
  }

  function abschliessen() {
    if (weg === 'vor_ort' && unterschrift) void ausfuehren(() => bestaetigeVorOrt(v.id, unterschrift, name.trim() || null))
    else if (weg === 'papier' && scan) void ausfuehren(() => ladePapierHoch(v.id, scan))
    else if (weg === 'ohne' && grund.trim()) void ausfuehren(() => schliesseOhneBestaetigungAb(v.id, grund.trim()))
  }
  const bereit = weg === 'vor_ort' ? !!unterschrift : weg === 'papier' ? !!scan : !!grund.trim()

  return (
    <div className="admin-modal-overlay" {...backdropCloseProps(() => { if (!busy) onClose() })}>
      <div className="admin-modal admin-modal-lg" role="dialog" aria-label={ART_TEXT[v.art]} onClick={e => e.stopPropagation()}>
        <div className="admin-modal-header">
          <div className="admin-modal-title">{ART_TEXT[v.art]} · {v.staff_name}</div>
          <button className="admin-modal-close" onClick={onClose}>×</button>
        </div>
        <div className="admin-modal-body">
          {fehler && <div className="admin-form-error">{fehler}</div>}
          <dl className="im-angaben">
            <dt>Status</dt><dd><span className={`admin-badge${offen ? ' im-badge-warn' : ''}`}>{abschlussText(v)}</span></dd>
            <dt>Fahrzeug</dt><dd>{v.vehicle_name ?? '— ohne Fahrzeug —'}</dd>
            {v.km_stand !== null && <><dt>Kilometerstand</dt><dd>{v.km_stand} km</dd></>}
            {v.bemerkung && <><dt>Bemerkung</dt><dd>{v.bemerkung}</dd></>}
            <dt>Angelegt</dt><dd>{datumZeit(v.created_at)}</dd>
          </dl>

          {v.positionen.length === 0 ? (
            <div className="im-leise">Keine einzelnen Gegenstände, nur das Fahrzeug.</div>
          ) : (
            <table className="admin-table im-an-bord">
              <tbody>
                {v.positionen.map(p => (
                  <tr key={zeilenSchluessel(p)}>
                    <td>
                      <strong>{p.bezeichnung}</strong>
                      <div className="im-leise">{[QUELLE_TEXT[p.quelle], p.inventar_nr, p.seriennummer].filter(Boolean).join(' · ')}</div>
                    </td>
                    <td>{p.fuehrung === 'menge' ? `${menge(p.menge)} ×` : ''}</td>
                    {ruecknahme && <td className="im-rechts">{p.ergebnis ? ERGEBNIS_TEXT[p.ergebnis] : ''}</td>}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {!offen && v.fehlende > 0 && (
            <div className="im-hinweis">
              {v.fehlende === 1 ? 'Ein Stück fehlt' : `${v.fehlende} Stücke fehlen`} und {v.fehlende === 1 ? 'bleibt' : 'bleiben'} bei
              der Person stehen, bis ihr entscheidet (Werkzeug öffnen → «Ausscheiden» oder «Umbuchen»).
            </div>
          )}

          <div className="im-knoepfe im-block">
            {v.hat_protokoll && (
              <a className="admin-btn admin-btn-secondary" href={uebergabeProtokollUrl(v.id)} target="_blank" rel="noreferrer">
                {offen ? 'Entwurf drucken' : 'Protokoll öffnen'}
              </a>
            )}
            {v.hat_scan && (
              <a className="admin-btn admin-btn-secondary" href={uebergabeScanUrl(v.id)} target="_blank" rel="noreferrer">
                Unterschriebenes Blatt
              </a>
            )}
          </div>

          {offen && (
            <div className="im-block">
              <div className="admin-section-title">Abschliessen</div>
              <div className="im-umschalter" role="tablist" aria-label="Weg">
                {(Object.keys(WEGE) as Weg[]).map(w => (
                  <button key={w} type="button" role="tab" aria-selected={weg === w}
                    className={`im-umschalter-knopf${weg === w ? ' aktiv' : ''}`} onClick={() => setWeg(w)}>{WEGE[w]}</button>
                ))}
              </div>
              {weg === 'vor_ort' && (
                <>
                  <p className="im-bestaetigung">{BESTAETIGUNG[v.art]}</p>
                  <UnterschriftFeld onChange={setUnterschrift} label={`Unterschrift ${v.staff_name}`} />
                  <div className="admin-form-group">
                    <label className="admin-form-label">Name im Protokoll</label>
                    <input className="admin-form-input" maxLength={120} value={name} onChange={e => setName(e.target.value)} />
                  </div>
                </>
              )}
              {weg === 'papier' && (
                <div className="admin-form-group">
                  <label className="admin-form-label">Unterschriebenes Blatt (PDF, JPEG oder PNG)</label>
                  <div className="im-leise">«Entwurf drucken», unterschreiben lassen, scannen oder fotografieren und hier hochladen.</div>
                  <input type="file" accept="application/pdf,image/jpeg,image/png" aria-label="Unterschriebenes Blatt"
                    onChange={e => setScan(e.target.files?.[0] ?? null)} />
                </div>
              )}
              {weg === 'ohne' && (
                <div className="admin-form-group">
                  <label className="admin-form-label">Grund *</label>
                  <textarea className="admin-form-input" rows={2} maxLength={500} value={grund}
                    placeholder="z.B. Person nicht mehr erreichbar" onChange={e => setGrund(e.target.value)} />
                  <div className="im-leise">Es wird gebucht; das Protokoll trägt keinen Unterschriftsvermerk.</div>
                </div>
              )}
            </div>
          )}
        </div>
        <div className="admin-modal-footer">
          {offen && (stornoFrage ? (
            <>
              <span className="im-leise">Vorgang stornieren? Es wird nichts gebucht.</span>
              <button className="admin-btn admin-btn-secondary" disabled={busy} onClick={() => setStornoFrage(false)}>Nein</button>
              <button className="admin-btn admin-btn-danger" disabled={busy}
                onClick={() => void ausfuehren(() => storniereUebergabe(v.id))}>Stornieren</button>
            </>
          ) : (
            <button className="admin-btn admin-btn-secondary" disabled={busy} onClick={() => setStornoFrage(true)}>Stornieren…</button>
          ))}
          <button className="admin-btn admin-btn-secondary" onClick={onClose} disabled={busy}>Schliessen</button>
          {offen && !stornoFrage && (
            <button className="admin-btn admin-btn-primary" disabled={busy || !bereit} onClick={abschliessen}>
              {busy ? 'Buchen…' : 'Abschliessen und buchen'}
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
