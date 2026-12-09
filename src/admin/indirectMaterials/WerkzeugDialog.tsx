// Werkzeug oder Gerät anlegen und bearbeiten — «wie Katalogmaterial» (Spec §6.2):
// derselbe Dialog-Aufbau, Foto per Strg+V. Das Anlegen bucht den Zugang am ersten
// Standort; danach ändert sich der Ort nur noch über «Umbuchen».
import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import {
  aendereWerkzeug, getWerkzeug, ladeImBildHoch, legeWerkzeugAn, loescheImBild,
} from '../../api/admin/indirectMaterials'
import type {
  ImFuehrung, ImStammsatz, ImStammsatzFelder, ImUebersicht, ImZustand,
} from '../../api/admin/indirectMaterials'
import { queryClient } from '../../shared/queryClient'
import { backdropCloseProps } from '../../shared/backdropClose'
import { BildFeld } from '../components/BildFeld'
import { useBildEinfuegen } from '../components/useBildEinfuegen'
import { DokumenteFeld, OrtSelect, Verlauf } from './ImFelder'
import { IM_KEY, ZUSTAENDE, leerZuNull, menge, ortAusWert } from './imModell'

export function WerkzeugDialog({ stammsatz, uebersicht, onClose, onBuchen, onAusscheiden }: {
  /** null = neu anlegen. */
  stammsatz: ImStammsatz | null
  uebersicht: ImUebersicht
  onClose: () => void
  onBuchen: (s: ImStammsatz) => void
  onAusscheiden: (s: ImStammsatz) => void
}) {
  const neu = stammsatz === null
  const s = stammsatz
  const detail = useQuery({
    queryKey: [...IM_KEY, 'werkzeug', s?.id],
    queryFn: () => getWerkzeug(s!.id),
    enabled: !neu,
  }, queryClient)

  const [bezeichnung, setBezeichnung] = useState(s?.bezeichnung ?? '')
  const [kategorie, setKategorie] = useState(s?.kategorie ?? '')
  const [fuehrung, setFuehrung] = useState<ImFuehrung>(s?.fuehrung ?? 'einzeln')
  const [inventarNr, setInventarNr] = useState(s ? (s.inventar_nr ?? '') : uebersicht.naechste_inventar_nr)
  const [seriennummer, setSeriennummer] = useState(s?.seriennummer ?? '')
  const [hersteller, setHersteller] = useState(s?.hersteller ?? '')
  const [typ, setTyp] = useState(s?.typ ?? '')
  const [anschaffungAm, setAnschaffungAm] = useState(s?.anschaffung_am ?? '')
  const [wert, setWert] = useState(s?.anschaffungswert != null ? String(s.anschaffungswert) : '')
  const [pruefung, setPruefung] = useState(s?.naechste_pruefung_am ?? '')
  const [zustand, setZustand] = useState<ImZustand>(s?.zustand ?? 'ok')
  const [notiz, setNotiz] = useState(s?.notiz ?? '')
  const [anfangsmenge, setAnfangsmenge] = useState('1')
  const [ort, setOrt] = useState('magazin')
  const bild = useBildEinfuegen(s?.image_url ?? null, !!s?.image_url)
  const [speichert, setSpeichert] = useState(false)
  const [fehler, setFehler] = useState('')

  const einzeln = fuehrung === 'einzeln'
  const nurLesen = !!s && !s.is_active

  async function speichern(e: React.FormEvent) {
    e.preventDefault()
    setFehler('')
    const betrag = wert.trim() ? Number(wert.replace(',', '.')) : null
    if (betrag != null && !(betrag >= 0)) { setFehler('Anschaffungswert ist keine Zahl.'); return }
    const felder: ImStammsatzFelder = {
      bezeichnung: bezeichnung.trim(),
      kategorie: leerZuNull(kategorie),
      inventar_nr: leerZuNull(inventarNr),
      seriennummer: einzeln ? leerZuNull(seriennummer) : null,
      hersteller: leerZuNull(hersteller),
      typ: leerZuNull(typ),
      anschaffung_am: anschaffungAm || null,
      anschaffungswert: betrag,
      naechste_pruefung_am: pruefung || null,
      zustand: einzeln ? zustand : null,
      notiz: leerZuNull(notiz),
    }
    setSpeichert(true)
    try {
      let id = s?.id
      if (!s) {
        const zahl = einzeln ? 1 : Number(anfangsmenge.replace(',', '.'))
        if (!(zahl > 0)) throw new Error('Die Anfangsmenge muss grösser als 0 sein.')
        const o = ortAusWert(ort)
        id = (await legeWerkzeugAn({ ...felder, fuehrung, menge: zahl, ort_art: o.art, ort_id: o.id })).id
      } else {
        await aendereWerkzeug(s.id, felder)
      }
      // Foto erst nach dem Stammsatz: beim Neuanlegen gibt es die id vorher nicht.
      if (id && bild.datei) await ladeImBildHoch('werkzeug', id, bild.datei)
      else if (id && bild.entfernen) await loescheImBild('werkzeug', id)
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
          <div className="admin-modal-title">{s ? s.bezeichnung : 'Neues Werkzeug / Gerät'}</div>
          <button className="admin-modal-close" onClick={onClose}>×</button>
        </div>
        <form id="im-werkzeug-form" onSubmit={speichern} className="admin-modal-body">
          {fehler && <div className="admin-form-error">{fehler}</div>}
          {nurLesen && <div className="admin-form-hint admin-form-hint-warn">Ausgeschieden am {s.ausgeschieden_am?.slice(0, 10)}. Nur noch zum Nachlesen.</div>}
          <fieldset className="im-felder" disabled={nurLesen}>
            <div className="admin-form-group">
              <label className="admin-form-label">Bezeichnung *</label>
              <input className="admin-form-input" value={bezeichnung} maxLength={200} required onChange={e => setBezeichnung(e.target.value)} />
            </div>
            <div className="admin-form-row">
              <div className="admin-form-group">
                <label className="admin-form-label">Kategorie</label>
                <input className="admin-form-input" list="im-kategorien" value={kategorie} maxLength={80} onChange={e => setKategorie(e.target.value)} />
                <datalist id="im-kategorien">
                  {uebersicht.kategorien.map(k => <option key={k} value={k} />)}
                </datalist>
              </div>
              <div className="admin-form-group">
                <label className="admin-form-label">Führung</label>
                <select className="admin-form-select" aria-label="Führung" value={fuehrung} disabled={!neu}
                  onChange={e => setFuehrung(e.target.value as ImFuehrung)}>
                  <option value="einzeln">Einzelstück (mit Seriennummer)</option>
                  <option value="menge">Mengenartikel (z.B. 4 Leitern)</option>
                </select>
                {neu && <div className="admin-form-hint">Lässt sich nach dem Anlegen nicht mehr ändern.</div>}
              </div>
            </div>
            <div className="admin-form-row">
              <div className="admin-form-group">
                <label className="admin-form-label">Inventar-Nr.</label>
                <input className="admin-form-input" value={inventarNr} maxLength={40} onChange={e => setInventarNr(e.target.value)} />
                {neu && <div className="admin-form-hint">Freiwillig; vorgeschlagen ist die nächste freie.</div>}
              </div>
              {einzeln && (
                <div className="admin-form-group">
                  <label className="admin-form-label">Seriennummer</label>
                  <input className="admin-form-input" value={seriennummer} maxLength={80} onChange={e => setSeriennummer(e.target.value)} />
                </div>
              )}
            </div>
            <div className="admin-form-row">
              <div className="admin-form-group">
                <label className="admin-form-label">Hersteller</label>
                <input className="admin-form-input" value={hersteller} maxLength={80} onChange={e => setHersteller(e.target.value)} />
              </div>
              <div className="admin-form-group">
                <label className="admin-form-label">Typ</label>
                <input className="admin-form-input" value={typ} maxLength={120} onChange={e => setTyp(e.target.value)} />
              </div>
            </div>
            <div className="admin-form-row admin-form-row-3">
              <div className="admin-form-group">
                <label className="admin-form-label">Angeschafft am</label>
                <input type="date" className="admin-form-input" value={anschaffungAm} onChange={e => setAnschaffungAm(e.target.value)} />
              </div>
              <div className="admin-form-group">
                <label className="admin-form-label">Anschaffungswert CHF</label>
                <input className="admin-form-input" inputMode="decimal" value={wert} onChange={e => setWert(e.target.value)} />
              </div>
              <div className="admin-form-group">
                <label className="admin-form-label">Nächste Prüfung</label>
                <input type="date" className="admin-form-input" value={pruefung} onChange={e => setPruefung(e.target.value)} />
              </div>
            </div>
            {neu ? (
              <div className="admin-form-row">
                {!einzeln && (
                  <div className="admin-form-group">
                    <label className="admin-form-label">Anfangsmenge</label>
                    <input className="admin-form-input" inputMode="decimal" value={anfangsmenge} onChange={e => setAnfangsmenge(e.target.value)} />
                  </div>
                )}
                <div className="admin-form-group">
                  <label className="admin-form-label">Erster Standort</label>
                  <OrtSelect wert={ort} onChange={setOrt} fahrzeuge={uebersicht.fahrzeuge} personen={uebersicht.personen} label="Erster Standort" />
                </div>
              </div>
            ) : einzeln && (
              <div className="admin-form-group">
                <label className="admin-form-label">Zustand</label>
                <select className="admin-form-select" aria-label="Zustand" value={zustand} onChange={e => setZustand(e.target.value as ImZustand)}>
                  {Object.entries(ZUSTAENDE).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select>
              </div>
            )}
            <div className="admin-form-group">
              <label className="admin-form-label">Notiz</label>
              <textarea className="admin-form-input" rows={2} value={notiz} maxLength={2000} onChange={e => setNotiz(e.target.value)} />
            </div>
            <BildFeld bild={bild} alt={bezeichnung} />
          </fieldset>

          {s && (
            <div className="im-block">
              <div className="admin-section-title">Standort</div>
              {s.orte.length === 0
                ? <div className="im-leise">{s.is_active ? 'Liegt nirgends.' : 'Ausgeschieden.'}</div>
                : <ul className="im-orte">{s.orte.map(o => <li key={`${o.ort_art}:${o.ort_id}`}>{einzeln ? o.ort_name : `${menge(o.menge)} × ${o.ort_name}`}</li>)}</ul>}
              {s.is_active && (
                <div className="im-knoepfe">
                  <button type="button" className="admin-btn admin-btn-secondary admin-btn-sm" onClick={() => onBuchen(s)}>Umbuchen…</button>
                  <button type="button" className="admin-btn admin-btn-secondary admin-btn-sm" onClick={() => onAusscheiden(s)}>Ausscheiden…</button>
                </div>
              )}
            </div>
          )}
          {s && detail.data && (
            <>
              <DokumenteFeld bezug="werkzeug" bezugId={s.id} dateien={detail.data.dateien}
                onGeaendert={() => void detail.refetch()} />
              <Verlauf bewegungen={detail.data.bewegungen} />
            </>
          )}
        </form>
        <div className="admin-modal-footer">
          <button className="admin-btn admin-btn-secondary" onClick={onClose}>{nurLesen ? 'Schliessen' : 'Abbrechen'}</button>
          {!nurLesen && (
            <button className="admin-btn admin-btn-primary" type="submit" form="im-werkzeug-form" disabled={speichert}>
              {speichert ? 'Speichern…' : 'Speichern'}
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
