// Ein Vorgang (Spec §7, §14.3): die eingefrorene Liste und, solange er offen ist, der
// Stand «wartet auf die Bestätigung in der App». Unterschrieben wird nur am Handy der
// Person; das Büro kann erinnern, ohne Bestätigung abschliessen (mit Grund) oder
// stornieren. Nach der Bestätigung: Protokoll, Annahme je Zeile und die Meldungen daraus.
import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { getMeldungen } from '../../api/admin/indirectMaterialMeldungen'
import {
  erinnereUebergabe, schliesseOhneBestaetigungAb, storniereUebergabe, uebergabeProtokollUrl, uebergabeScanUrl,
} from '../../api/admin/indirectMaterialUebergaben'
import type { ImUebergabe } from '../../api/admin/indirectMaterialUebergaben'
import { backdropCloseProps } from '../../shared/backdropClose'
import { queryClient } from '../../shared/queryClient'
import { IM_KEY, datumZeit, menge } from './imModell'
import { MELDUNG_ART_TEXT, MELDUNG_STATUS_TEXT } from './meldungModell'
import { ART_TEXT, ERGEBNIS_TEXT, QUELLE_TEXT, abschlussText, annahmeText, zeilenSchluessel } from './uebergabeModell'

type Frage = 'ohne' | 'storno' | null

export function UebergabeDialog({ vorgang, onClose, onMeldungen }: {
  vorgang: ImUebergabe
  onClose: () => void
  /** Sprung in den Reiter «Meldungen». */
  onMeldungen?: () => void
}) {
  const [v, setV] = useState(vorgang)
  const [frage, setFrage] = useState<Frage>(null)
  const [grund, setGrund] = useState('')
  const [busy, setBusy] = useState(false)
  const [fehler, setFehler] = useState('')
  const [erinnert, setErinnert] = useState(false)
  const offen = v.status === 'offen'
  const ruecknahme = v.art === 'ruecknahme'
  const mitAnnahme = v.status === 'bestaetigt' && v.positionen.some(p => p.annahme)
  const meldungen = useQuery({
    queryKey: [...IM_KEY, 'meldungen', 'alle'],
    queryFn: () => getMeldungen(),
    enabled: v.status === 'bestaetigt',
  }, queryClient)
  const ausVorgang = (meldungen.data ?? []).filter(m => m.handover_id === v.id)

  async function ausfuehren(aktion: () => Promise<ImUebergabe>, danach?: () => void) {
    setBusy(true)
    setFehler('')
    try {
      setV(await aktion())
      setFrage(null)
      danach?.()
      await queryClient.invalidateQueries({ queryKey: IM_KEY })
    } catch (err) {
      setFehler(err instanceof Error ? err.message : 'Das hat nicht geklappt.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="admin-modal-overlay" {...backdropCloseProps(() => { if (!busy) onClose() })}>
      <div className="admin-modal admin-modal-lg" role="dialog" aria-label={ART_TEXT[v.art]} onClick={e => e.stopPropagation()}>
        <div className="admin-modal-header">
          <div className="admin-modal-title">{ART_TEXT[v.art]} · {v.staff_name}</div>
          <button className="admin-modal-close" onClick={onClose}>×</button>
        </div>
        <div className="admin-modal-body">
          {fehler && <div className="admin-form-error">{fehler}</div>}
          {offen && (
            <div className="im-hinweis" role="status">
              <strong>Wartet auf die Bestätigung von {v.staff_name} in der App</strong>, seit {datumZeit(v.created_at)}.
              {!v.person_kann_bestaetigen && (
                <div>{v.staff_name} sieht Betriebsmaterial in der App nicht und kann nicht bestätigen.</div>
              )}
              {erinnert && <div>Erinnerung geschickt.</div>}
            </div>
          )}
          <dl className="im-angaben">
            <dt>Status</dt><dd><span className={`admin-badge${offen ? ' im-badge-warn' : ''}`}>{abschlussText(v)}</span></dd>
            <dt>Fahrzeug</dt>
            <dd>
              {v.vehicle_name ?? '— ohne Fahrzeug —'}
              {v.fahrzeug_annahme && <div className="im-leise">{annahmeText(v.art, v.fahrzeug_annahme, v.fahrzeug_annahme_text)}</div>}
            </dd>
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
                    {ruecknahme && <td>{p.ergebnis ? ERGEBNIS_TEXT[p.ergebnis] : ''}</td>}
                    {mitAnnahme && (
                      <td className={`im-rechts${p.annahme && p.annahme !== 'ok' ? ' im-faellig-vorbei' : ''}`}>
                        {annahmeText(v.art, p.annahme, p.annahme_text)}
                      </td>
                    )}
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

          {ausVorgang.length > 0 && (
            <div className="im-block">
              <div className="admin-section-title">Meldungen aus der Bestätigung</div>
              <ul className="im-meldungen-kurz">
                {ausVorgang.map(m => (
                  <li key={m.id}>
                    <span className="admin-badge im-badge-warn">{MELDUNG_ART_TEXT[m.art]}</span> {m.bezeichnung}
                    {m.text ? `: ${m.text}` : ''} <span className="im-leise">({MELDUNG_STATUS_TEXT[m.status]})</span>
                  </li>
                ))}
              </ul>
              {onMeldungen && (
                <button type="button" className="im-link" onClick={onMeldungen}>Zu den Meldungen →</button>
              )}
            </div>
          )}

          {(v.hat_protokoll || v.hat_scan) && (
            <div className="im-knoepfe im-block">
              {v.hat_protokoll && (
                <a className="admin-btn admin-btn-secondary" href={uebergabeProtokollUrl(v.id)} target="_blank" rel="noreferrer">
                  Protokoll öffnen
                </a>
              )}
              {v.hat_scan && (
                <a className="admin-btn admin-btn-secondary" href={uebergabeScanUrl(v.id)} target="_blank" rel="noreferrer">
                  Unterschriebenes Blatt
                </a>
              )}
            </div>
          )}

          {offen && frage === 'ohne' && (
            <div className="admin-form-group im-block">
              <label className="admin-form-label" htmlFor="im-ohne-grund">Grund *</label>
              <textarea id="im-ohne-grund" className="admin-form-input" rows={2} maxLength={500} value={grund}
                placeholder="z.B. Person nicht mehr erreichbar" onChange={e => setGrund(e.target.value)} />
              <div className="im-leise">Es wird gebucht; das Protokoll trägt keine Unterschrift und vermerkt den Grund.</div>
            </div>
          )}
        </div>
        <div className="admin-modal-footer">
          {offen && frage === 'storno' && (
            <>
              <span className="im-leise">Vorgang stornieren? Es wird nichts gebucht.</span>
              <button className="admin-btn admin-btn-secondary" disabled={busy} onClick={() => setFrage(null)}>Nein</button>
              <button className="admin-btn admin-btn-danger" disabled={busy}
                onClick={() => void ausfuehren(() => storniereUebergabe(v.id))}>Stornieren</button>
            </>
          )}
          {offen && frage === 'ohne' && (
            <>
              <button className="admin-btn admin-btn-secondary" disabled={busy} onClick={() => setFrage(null)}>Zurück</button>
              <button className="admin-btn admin-btn-primary" disabled={busy || !grund.trim()}
                onClick={() => void ausfuehren(() => schliesseOhneBestaetigungAb(v.id, grund.trim()))}>
                {busy ? 'Buchen…' : 'Ohne Bestätigung abschliessen'}
              </button>
            </>
          )}
          {offen && frage === null && (
            <>
              <button className="admin-btn admin-btn-secondary" disabled={busy} onClick={() => setFrage('storno')}>Stornieren…</button>
              <button className="admin-btn admin-btn-secondary" disabled={busy} onClick={() => setFrage('ohne')}>
                Ohne Bestätigung abschliessen…
              </button>
              <button className="admin-btn admin-btn-primary" disabled={busy || !v.person_kann_bestaetigen}
                onClick={() => void ausfuehren(() => erinnereUebergabe(v.id), () => setErinnert(true))}>
                Erneut erinnern
              </button>
            </>
          )}
          {!offen && <button className="admin-btn admin-btn-secondary" onClick={onClose}>Schliessen</button>}
        </div>
      </div>
    </div>
  )
}
