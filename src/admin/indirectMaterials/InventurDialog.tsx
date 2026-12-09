// Eine Inventur im Büro (Spec §9). Offen und dem Büro zugeteilt: hier ausfüllen. Offen bei
// einer Person: warten, bis sie einreicht (das Büro darf trotzdem ausfüllen, etwa wenn es
// mit ihr zusammen zählt). Eingereicht: je Abweichung entscheiden — ausbuchen, als defekt
// führen, ins Magazin, Fund aufnehmen oder «bleibt, wird gesucht» — und abschliessen;
// erst dann wird gebucht (`ref = inventur:<id>`).
import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import {
  brecheInventurAb, erfasseInventur, getInventur, schliesseInventurAb,
} from '../../api/admin/indirectMaterialInventuren'
import type { ImInventur, ImInventurDetail, InventurEntscheid } from '../../api/admin/indirectMaterialInventuren'
import { InventurZaehlen } from '../../indirectMaterials/InventurZaehlen'
import { BEFUND_TEXT } from '../../indirectMaterials/inventurModell'
import { backdropCloseProps } from '../../shared/backdropClose'
import { queryClient } from '../../shared/queryClient'
import { IM_KEY, datumZeit } from './imModell'
import {
  ABWEICHUNG_TEXT, ENTSCHEID_TEXT, STATUS_TEXT, alleEntscheide, differenzText, entscheidVon, standText,
} from './inventurBueroModell'

export function InventurDialog({ inventur, onClose }: { inventur: Pick<ImInventur, 'id' | 'ort_name'>; onClose: () => void }) {
  const key = [...IM_KEY, 'inventur', inventur.id]
  const { data, isLoading, isError, error } = useQuery({ queryKey: key, queryFn: () => getInventur(inventur.id) }, queryClient)
  const [gewaehlt, setGewaehlt] = useState<Record<string, InventurEntscheid>>({})
  const [zaehlen, setZaehlen] = useState(false)
  const [abbruchFrage, setAbbruchFrage] = useState(false)
  const [busy, setBusy] = useState(false)
  const [fehler, setFehler] = useState('')

  async function ausfuehren(aktion: () => Promise<ImInventurDetail>) {
    setBusy(true)
    setFehler('')
    try {
      queryClient.setQueryData(key, await aktion())
      setZaehlen(false)
      setAbbruchFrage(false)
      await queryClient.invalidateQueries({ queryKey: IM_KEY })
    } catch (e) {
      setFehler(e instanceof Error ? e.message : 'Das hat nicht geklappt.')
    } finally {
      setBusy(false)
    }
  }

  const c = data?.inventur
  const positionen = data?.positionen ?? []
  const laufend = c?.status === 'offen' || c?.status === 'eingereicht'
  const zeigeZaehlen = c?.status === 'offen' && (zaehlen || !c.assigned_staff_id)
  const abweichungen = positionen.filter(p => p.abweichung)

  return (
    <div className="admin-modal-overlay" {...backdropCloseProps(() => { if (!busy) onClose() })}>
      <div className="admin-modal admin-modal-lg" role="dialog" aria-label={`Inventur ${inventur.ort_name}`} onClick={e => e.stopPropagation()}>
        <div className="admin-modal-header">
          <div className="admin-modal-title">Inventur · {c?.ort_name ?? inventur.ort_name}</div>
          <button className="admin-modal-close" onClick={onClose}>×</button>
        </div>
        <div className="admin-modal-body">
          {isLoading && <div className="admin-loading"><div className="admin-spinner" /> Laden…</div>}
          {isError && <div className="admin-form-error">{error instanceof Error ? error.message : 'Laden fehlgeschlagen'}</div>}
          {fehler && <div className="admin-form-error">{fehler}</div>}
          {c && (
            <dl className="im-angaben">
              <dt>Status</dt><dd><span className={`admin-badge${c.status === 'eingereicht' ? ' im-badge-warn' : ''}`}>{STATUS_TEXT[c.status]}</span></dd>
              <dt>Zählt</dt><dd>{c.assigned_name ?? 'Büro'}</dd>
              <dt>Gestartet</dt><dd>{datumZeit(c.started_at)}{c.ausloeser === 'rhythmus' ? ' (Rhythmus)' : ''}</dd>
              {c.eingereicht_at && <><dt>Eingereicht</dt><dd>{datumZeit(c.eingereicht_at)}</dd></>}
              {c.closed_at && <><dt>{STATUS_TEXT[c.status]}</dt><dd>{datumZeit(c.closed_at)}</dd></>}
              {c.notiz && <><dt>Hinweis</dt><dd>{c.notiz}</dd></>}
              <dt>Stand</dt><dd>{standText(c)}</dd>
            </dl>
          )}

          {c && zeigeZaehlen && (
            <InventurZaehlen positionen={positionen.filter(p => p.befund !== 'fund')}
              funde={positionen.filter(p => p.befund === 'fund').map(p => ({ bezeichnung: p.bezeichnung, ist_menge: p.ist_menge, notiz: p.notiz }))}
              gesperrt={busy} onSpeichern={body => ausfuehren(() => erfasseInventur(c.id, body)).then(() => undefined)} />
          )}

          {c && c.status === 'offen' && c.assigned_staff_id && !zaehlen && (
            <div className="im-leise">
              {c.assigned_name} füllt die Inventur in der App aus.{' '}
              <button type="button" className="im-link" onClick={() => setZaehlen(true)}>Hier ausfüllen</button>
            </div>
          )}

          {c && !zeigeZaehlen && (abweichungen.length === 0 ? (
            <div className="im-leise">{c.gezaehlt ? 'Keine Abweichung zum Soll.' : 'Noch nichts gezählt.'}</div>
          ) : (
            <table className="admin-table im-an-bord">
              <thead><tr><th>Gegenstand</th><th>Befund</th><th>Entscheid</th></tr></thead>
              <tbody>
                {abweichungen.map(p => (
                  <tr key={p.id}>
                    <td>
                      <strong>{p.bezeichnung}</strong>
                      {p.inventar_nr && <span className="im-leise"> · Nr. {p.inventar_nr}</span>}
                      {p.notiz && <div className="im-leise">{p.notiz}</div>}
                    </td>
                    <td>
                      {p.abweichung && ABWEICHUNG_TEXT[p.abweichung]} {differenzText(p)}
                      {p.befund && p.befund !== 'fund' && p.fuehrung === 'menge' && (
                        <div className="im-leise">Soll {p.soll_menge}, Ist {p.ist_menge ?? '—'} ({BEFUND_TEXT[p.befund]})</div>
                      )}
                    </td>
                    <td>
                      {laufend ? (
                        <select className="admin-form-select" aria-label={`Entscheid ${p.bezeichnung}`}
                          value={entscheidVon(p, gewaehlt) ?? ''} disabled={busy}
                          onChange={e => setGewaehlt(alt => ({ ...alt, [p.id]: e.target.value as InventurEntscheid }))}>
                          {p.entscheide.map(x => <option key={x} value={x}>{ENTSCHEID_TEXT[x]}</option>)}
                        </select>
                      ) : (p.entscheid ? ENTSCHEID_TEXT[p.entscheid] : '—')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ))}

          {abbruchFrage && (
            <div className="admin-form-error">
              Inventur abbrechen? Es wird nichts gebucht.{' '}
              <button type="button" className="admin-btn admin-btn-secondary" disabled={busy}
                onClick={() => c && void ausfuehren(() => brecheInventurAb(c.id))}>Ja, abbrechen</button>
            </div>
          )}
        </div>
        <div className="admin-modal-footer">
          {laufend && !abbruchFrage && (
            <button className="admin-btn admin-btn-secondary" disabled={busy} onClick={() => setAbbruchFrage(true)}>Inventur abbrechen</button>
          )}
          <button className="admin-btn admin-btn-secondary" onClick={onClose}>Schliessen</button>
          {c && laufend && !zeigeZaehlen && (
            <button className="admin-btn admin-btn-primary" disabled={busy}
              onClick={() => void ausfuehren(() => schliesseInventurAb(c.id, alleEntscheide(positionen, gewaehlt)))}>
              {busy ? 'Wird gebucht…' : 'Abschliessen und buchen'}
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
