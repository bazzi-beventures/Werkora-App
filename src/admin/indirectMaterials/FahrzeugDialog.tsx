// Fahrzeug anlegen und bearbeiten (Spec §6.1). Die Fahrzeugmaske ist der Ort, an dem
// alles zusammenläuft: Stammdaten, verantwortliche Person, «An Bord», Dokumente,
// Übergaben, Verlauf. Beim Mitarbeiter steht nur ein Link hierher (E8a).
//
// Die Person setzt seit Phase 2 nur «Übergeben…» / «Zurücknehmen…» (§5.1); hier steht
// sie nur zum Lesen.
import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import {
  aendereFahrzeug, getFahrzeug, ladeImBildHoch, legeFahrzeugAn, loescheImBild,
} from '../../api/admin/indirectMaterials'
import type {
  ImAnBord, ImFahrzeug, ImFahrzeugArt, ImFahrzeugFelder,
} from '../../api/admin/indirectMaterials'
import { getUebergaben } from '../../api/admin/indirectMaterialUebergaben'
import type { ImUebergabe } from '../../api/admin/indirectMaterialUebergaben'
import { queryClient } from '../../shared/queryClient'
import { backdropCloseProps } from '../../shared/backdropClose'
import { ImageThumb } from '../../shared/FileThumb'
import { BildFeld } from '../components/BildFeld'
import { useBildEinfuegen } from '../components/useBildEinfuegen'
import { DokumenteFeld, Verlauf } from './ImFelder'
import type { UebergabeStart } from './UebergabeNeuDialog'
import { FAHRZEUG_ARTEN, IM_KEY, ZUSTAENDE, datumZeit, leerZuNull, menge } from './imModell'
import { ART_TEXT, abschlussText } from './uebergabeModell'

export function FahrzeugDialog({ fahrzeug, onClose, onUmbuchen, onVorgang, onOeffneVorgang }: {
  /** null = neu anlegen. */
  fahrzeug: ImFahrzeug | null
  onClose: () => void
  /** «Übergeben…» / «Zurücknehmen…» (§7). */
  onVorgang: (start: UebergabeStart) => void
  onOeffneVorgang: (v: ImUebergabe) => void
  /** Ein Stück an Bord umbuchen (ins Magazin, auf ein anderes Fahrzeug). */
  onUmbuchen: (zeile: ImAnBord, vehicleId: string) => void
}) {
  const neu = fahrzeug === null
  const f = fahrzeug
  const detail = useQuery({
    queryKey: [...IM_KEY, 'fahrzeug', f?.id],
    queryFn: () => getFahrzeug(f!.id),
    enabled: !neu,
  }, queryClient)
  const vorgaenge = useQuery({
    queryKey: [...IM_KEY, 'uebergaben', 'fahrzeug', f?.id],
    queryFn: () => getUebergaben({ vehicleId: f!.id }),
    enabled: !neu,
  }, queryClient)

  const [name, setName] = useState(f?.name ?? '')
  const [kennzeichen, setKennzeichen] = useState(f?.kennzeichen ?? '')
  const [markeModell, setMarkeModell] = useState(f?.marke_modell ?? '')
  const [art, setArt] = useState<ImFahrzeugArt>(f?.art ?? 'lieferwagen')
  const [aktiv, setAktiv] = useState(f?.is_active ?? true)
  const [mfk, setMfk] = useState(f?.mfk_faellig_am ?? '')
  const [service, setService] = useState(f?.service_faellig_am ?? '')
  const [notiz, setNotiz] = useState(f?.notiz ?? '')
  const bild = useBildEinfuegen(f?.image_url ?? null, !!f?.image_url)
  const [speichert, setSpeichert] = useState(false)
  const [fehler, setFehler] = useState('')

  const offenerVorgang = vorgaenge.data?.find(v => v.status === 'offen')
  const anBord = detail.data?.an_bord ?? []

  async function speichern(e: React.FormEvent) {
    e.preventDefault()
    setFehler('')
    const felder: ImFahrzeugFelder = {
      name: name.trim(),
      kennzeichen: leerZuNull(kennzeichen),
      marke_modell: leerZuNull(markeModell),
      art,
      staff_id: f?.staff_id ?? null,
      is_active: aktiv,
      mfk_faellig_am: mfk || null,
      service_faellig_am: service || null,
      notiz: leerZuNull(notiz),
    }
    setSpeichert(true)
    try {
      const id = f ? (await aendereFahrzeug(f.id, felder)).id : (await legeFahrzeugAn(felder)).id
      if (bild.datei) await ladeImBildHoch('fahrzeuge', id, bild.datei)
      else if (bild.entfernen) await loescheImBild('fahrzeuge', id)
      await queryClient.invalidateQueries({ queryKey: IM_KEY })
      onClose()
    } catch (err) {
      setFehler(err instanceof Error ? err.message : 'Speichern fehlgeschlagen')
    } finally {
      setSpeichert(false)
    }
  }

  return (
    <div className="admin-modal-overlay" {...backdropCloseProps(onClose)}>
      <div className="admin-modal admin-modal-lg" onClick={e => e.stopPropagation()}>
        <div className="admin-modal-header">
          <div className="admin-modal-title">{f ? f.name : 'Neues Fahrzeug'}</div>
          <button className="admin-modal-close" onClick={onClose}>×</button>
        </div>
        <form id="im-fahrzeug-form" onSubmit={speichern} className="admin-modal-body">
          {fehler && <div className="admin-form-error">{fehler}</div>}
          <div className="admin-form-row">
            <div className="admin-form-group">
              <label className="admin-form-label">Rufname *</label>
              <input className="admin-form-input" value={name} maxLength={80} required placeholder="z.B. Bus 3" onChange={e => setName(e.target.value)} />
            </div>
            <div className="admin-form-group">
              <label className="admin-form-label">Kennzeichen</label>
              <input className="admin-form-input" value={kennzeichen} maxLength={20} placeholder="LU 123 456" onChange={e => setKennzeichen(e.target.value)} />
            </div>
          </div>
          <div className="admin-form-row">
            <div className="admin-form-group">
              <label className="admin-form-label">Marke / Modell</label>
              <input className="admin-form-input" value={markeModell} maxLength={120} onChange={e => setMarkeModell(e.target.value)} />
            </div>
            <div className="admin-form-group">
              <label className="admin-form-label">Art</label>
              <select className="admin-form-select" aria-label="Art" value={art} onChange={e => setArt(e.target.value as ImFahrzeugArt)}>
                {Object.entries(FAHRZEUG_ARTEN).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </div>
          </div>
          {f && (
            <div className="admin-form-group">
              <label className="admin-form-label">Verantwortliche Person</label>
              <div className="im-person-fest">
                <strong>{f.staff_name ?? 'Poolfahrzeug, niemand fest'}</strong>
                {offenerVorgang ? (
                  <button type="button" className="admin-btn admin-btn-secondary admin-btn-sm"
                    onClick={() => onOeffneVorgang(offenerVorgang)}>{ART_TEXT[offenerVorgang.art]} offen →</button>
                ) : f.staff_id ? (
                  <button type="button" className="admin-btn admin-btn-secondary admin-btn-sm"
                    onClick={() => onVorgang({ art: 'ruecknahme', vehicleId: f.id, staffId: f.staff_id ?? undefined })}>Zurücknehmen…</button>
                ) : f.is_active && (
                  <button type="button" className="admin-btn admin-btn-secondary admin-btn-sm"
                    onClick={() => onVorgang({ art: 'uebergabe', vehicleId: f.id })}>Übergeben…</button>
                )}
              </div>
            </div>
          )}
          <div className="admin-form-row">
            <div className="admin-form-group">
              <label className="admin-form-label">MFK fällig</label>
              <input type="date" className="admin-form-input" value={mfk} onChange={e => setMfk(e.target.value)} />
            </div>
            <div className="admin-form-group">
              <label className="admin-form-label">Service fällig</label>
              <input type="date" className="admin-form-input" value={service} onChange={e => setService(e.target.value)} />
            </div>
          </div>
          <div className="admin-form-group">
            <label className="admin-form-label">Notiz</label>
            <textarea className="admin-form-input" rows={2} value={notiz} maxLength={2000} onChange={e => setNotiz(e.target.value)} />
          </div>
          {!neu && (
            <label className="im-haekchen">
              <input type="checkbox" checked={aktiv} onChange={e => setAktiv(e.target.checked)} />
              Aktiv (abwählen, wenn das Fahrzeug verkauft oder ausser Betrieb ist; vorher alles ausladen)
            </label>
          )}
          <BildFeld bild={bild} alt={name} />

          {f && (
            <div className="im-block">
              <div className="admin-section-title">An Bord</div>
              {anBord.length === 0 ? (
                <div className="im-leise">{detail.isLoading ? 'Laden…' : 'Nichts an Bord. Werkzeug kommt über «Umbuchen» oder beim Anlegen auf das Fahrzeug.'}</div>
              ) : (
                <table className="admin-table im-an-bord">
                  <tbody>
                    {anBord.map(z => (
                      <tr key={z.indirect_material_id}>
                        <td className="im-foto-zelle">{z.image_url && <ImageThumb url={z.image_url} label={z.bezeichnung} size={32} />}</td>
                        <td>
                          <strong>{z.bezeichnung}</strong>
                          <div className="im-leise">{[z.kategorie, z.inventar_nr, z.seriennummer].filter(Boolean).join(' · ')}</div>
                        </td>
                        <td>{z.fuehrung === 'menge' ? `${menge(z.menge)} ×` : (z.zustand && z.zustand !== 'ok' ? ZUSTAENDE[z.zustand] : '')}</td>
                        <td className="im-rechts">
                          <button type="button" className="admin-btn admin-btn-secondary admin-btn-sm" onClick={() => onUmbuchen(z, f.id)}>Umbuchen…</button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}
          {f && detail.data && (
            <>
              <DokumenteFeld bezug="fahrzeuge" bezugId={f.id} dateien={detail.data.dateien}
                onGeaendert={() => void detail.refetch()} />
              {(vorgaenge.data?.length ?? 0) > 0 && (
                <div className="im-block">
                  <div className="admin-section-title">Übergaben und Rücknahmen</div>
                  <table className="admin-table">
                    <tbody>
                      {vorgaenge.data!.map(v => (
                        <tr key={v.id} className="im-zeile" onClick={() => onOeffneVorgang(v)}>
                          <td>{datumZeit(v.created_at)}</td>
                          <td>{ART_TEXT[v.art]}</td>
                          <td>{v.staff_name}</td>
                          <td>{abschlussText(v)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              <Verlauf bewegungen={detail.data.bewegungen} mitBezeichnung />
            </>
          )}
        </form>
        <div className="admin-modal-footer">
          <button className="admin-btn admin-btn-secondary" onClick={onClose}>Abbrechen</button>
          <button className="admin-btn admin-btn-primary" type="submit" form="im-fahrzeug-form" disabled={speichert}>
            {speichert ? 'Speichern…' : 'Speichern'}
          </button>
        </div>
      </div>
    </div>
  )
}
