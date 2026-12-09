// Die beiden Listen des Reiters (Spec §6.1, §6.2): Werkzeug & Geräte mit Suche und
// Filtern, Fahrzeuge mit Person, Positionen an Bord und Fälligkeiten.
import { useMemo, useState } from 'react'
import type { ImFahrzeug, ImStammsatz, ImUebersicht } from '../../api/admin/indirectMaterials'
import { ImageThumb } from '../../shared/FileThumb'
import { todayISO } from '../utils/format'
import {
  FAHRZEUG_ARTEN, LEERER_FILTER, ZUSTAENDE, faelligkeit, filtereFahrzeuge, filtereWerkzeug,
  ortGruppen, standortText,
} from './imModell'
import type { FahrzeugFilter, ImStatusFilter, WerkzeugFilter } from './imModell'

export function WerkzeugListe({ uebersicht, onOeffnen, startStandort }: {
  uebersicht: ImUebersicht
  onOeffnen: (s: ImStammsatz) => void
  /** Direktsprung «Werkzeug bei der Person» (Link beim Mitarbeiter). */
  startStandort?: string
}) {
  const [f, setF] = useState<WerkzeugFilter>({ ...LEERER_FILTER, standort: startStandort ?? '' })
  const zeilen = useMemo(() => filtereWerkzeug(uebersicht.materialien, f), [uebersicht.materialien, f])
  const kategorien = useMemo(
    () => [...new Set(uebersicht.materialien.map(m => m.kategorie).filter((k): k is string => !!k))].sort(),
    [uebersicht.materialien],
  )
  const setze = (teil: Partial<WerkzeugFilter>) => setF(alt => ({ ...alt, ...teil }))

  return (
    <div className="admin-table-wrap">
      <div className="admin-filter-bar im-filter">
        <input className="admin-search" placeholder="Bezeichnung, Inventar- oder Seriennummer…"
          value={f.suche} onChange={e => setze({ suche: e.target.value })} />
        <select className="admin-form-select" aria-label="Kategorie" value={f.kategorie} onChange={e => setze({ kategorie: e.target.value })}>
          <option value="">Alle Kategorien</option>
          {kategorien.map(k => <option key={k} value={k}>{k}</option>)}
        </select>
        <select className="admin-form-select" aria-label="Standort" value={f.standort} onChange={e => setze({ standort: e.target.value })}>
          <option value="">Alle Standorte</option>
          {ortGruppen(uebersicht.fahrzeuge, uebersicht.personen, f.standort).map(g => {
            const o = g.optionen.map(x => <option key={x.wert} value={x.wert}>{x.label}</option>)
            return g.label ? <optgroup key={g.label} label={g.label}>{o}</optgroup> : o
          })}
        </select>
        <select className="admin-form-select" aria-label="Zustand" value={f.zustand} onChange={e => setze({ zustand: e.target.value as WerkzeugFilter['zustand'] })}>
          <option value="">Alle Zustände</option>
          {Object.entries(ZUSTAENDE).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <select className="admin-form-select" aria-label="Status" value={f.status} onChange={e => setze({ status: e.target.value as ImStatusFilter })}>
          <option value="aktiv">Im Einsatz</option>
          <option value="ausgeschieden">Ausgeschieden</option>
          <option value="alle">Alle</option>
        </select>
      </div>
      {zeilen.length === 0 ? (
        <div className="admin-table-empty">
          {uebersicht.materialien.length === 0
            ? 'Noch kein Werkzeug erfasst. «Neu» legt ein Stück an, «Import» übernimmt eine bestehende Liste.'
            : 'Nichts gefunden.'}
        </div>
      ) : (
        <table className="admin-table">
          <thead>
            <tr>
              <th className="im-foto-zelle" aria-label="Foto" />
              <th>Bezeichnung</th>
              <th>Kategorie</th>
              <th>Inventar-Nr.</th>
              <th>Standort</th>
              <th>Zustand</th>
            </tr>
          </thead>
          <tbody>
            {zeilen.map(s => (
              <tr key={s.id} className="im-zeile" onClick={() => onOeffnen(s)}>
                <td className="im-foto-zelle">{s.image_url && <ImageThumb url={s.image_url} label={s.bezeichnung} size={28} hoverPreview />}</td>
                <td>
                  <strong>{s.bezeichnung}</strong>
                  {(s.hersteller || s.typ || s.seriennummer) && (
                    <div className="im-leise">{[s.hersteller, s.typ, s.seriennummer && `SN ${s.seriennummer}`].filter(Boolean).join(' · ')}</div>
                  )}
                </td>
                <td>{s.kategorie ?? '—'}</td>
                <td className="im-mono">{s.inventar_nr ?? '—'}</td>
                <td className={s.is_active ? undefined : 'im-leise'}>{standortText(s)}</td>
                <td>{s.zustand && s.zustand !== 'ok' ? <span className="admin-badge im-badge-warn">{ZUSTAENDE[s.zustand]}</span> : ''}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  )
}

function Faellig({ datum, heute, label }: { datum: string | null; heute: string; label: string }) {
  const fa = faelligkeit(datum, heute)
  if (!fa) return null
  return <div className={fa.vorbei ? 'im-faellig-vorbei' : 'im-leise'}>{label} {fa.text}</div>
}

export function FahrzeugListe({ fahrzeuge, onOeffnen }: {
  fahrzeuge: ImFahrzeug[]
  onOeffnen: (f: ImFahrzeug) => void
}) {
  const [filter, setFilter] = useState<FahrzeugFilter>('aktiv')
  const [suche, setSuche] = useState('')
  const zeilen = useMemo(() => filtereFahrzeuge(fahrzeuge, filter, suche), [fahrzeuge, filter, suche])
  const heute = todayISO()

  return (
    <div className="admin-table-wrap">
      <div className="admin-filter-bar im-filter">
        <input className="admin-search" placeholder="Rufname, Kennzeichen, Person…" value={suche} onChange={e => setSuche(e.target.value)} />
        <select className="admin-form-select" aria-label="Filter" value={filter} onChange={e => setFilter(e.target.value as FahrzeugFilter)}>
          <option value="aktiv">Aktive</option>
          <option value="ohne_person">Ohne Person</option>
          <option value="inaktiv">Inaktive</option>
          <option value="alle">Alle</option>
        </select>
      </div>
      {zeilen.length === 0 ? (
        <div className="admin-table-empty">
          {fahrzeuge.length === 0 ? 'Noch kein Fahrzeug erfasst.' : 'Nichts gefunden.'}
        </div>
      ) : (
        <table className="admin-table">
          <thead>
            <tr>
              <th className="im-foto-zelle" aria-label="Foto" />
              <th>Rufname</th>
              <th>Kennzeichen</th>
              <th>Art</th>
              <th>Verantwortlich</th>
              <th className="im-rechts">An Bord</th>
              <th>Fällig</th>
            </tr>
          </thead>
          <tbody>
            {zeilen.map(v => (
              <tr key={v.id} className="im-zeile" onClick={() => onOeffnen(v)}>
                <td className="im-foto-zelle">{v.image_url && <ImageThumb url={v.image_url} label={v.name} size={28} hoverPreview />}</td>
                <td>
                  <strong>{v.name}</strong>
                  {v.marke_modell && <div className="im-leise">{v.marke_modell}</div>}
                  {!v.is_active && <div className="im-leise">inaktiv</div>}
                </td>
                <td className="im-mono">{v.kennzeichen ?? '—'}</td>
                <td>{FAHRZEUG_ARTEN[v.art]}</td>
                <td>{v.staff_name ?? <span className="im-leise">Pool</span>}</td>
                <td className="im-rechts">{v.positionen}</td>
                <td>
                  <Faellig datum={v.mfk_faellig_am} heute={heute} label="MFK" />
                  <Faellig datum={v.service_faellig_am} heute={heute} label="Service" />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  )
}
