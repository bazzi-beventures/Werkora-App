// «Daten an Werkora» — der Betrieb übergibt Dateien sicher an das Werkora-Team.
// Spec docs/specs/datenuebergabe.md §5.4, Modul `datenuebergabe`.
//
// Briefkasten, keine Ablage (Spec E4): die Liste zeigt Name, Kategorie und Zeitpunkt,
// aber keinen Link. Abgelehnte Dateien nennt die Antwort einzeln mit Grund; die
// übrigen sind dann schon gespeichert. Lesen über TanStack Query mit dem gemeinsamen
// Client (Wurzel-CLAUDE.md, «Datenzugriff im Frontend»).
import { useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { queryClient } from '../../shared/queryClient'
import { fmtDate } from '../utils/format'
import {
  groesse, ladeDatenuebergabe, sendeDateien,
  type DatenuebergabeUpload,
} from '../../api/datenuebergabe'
import './datenuebergabe.css'

const KEY = ['datenuebergabe'] as const

export default function DatenuebergabeScreen() {
  const { data, isLoading, isError } = useQuery({ queryKey: KEY, queryFn: ladeDatenuebergabe }, queryClient)
  const [kategorie, setKategorie] = useState('')
  const [hinweis, setHinweis] = useState('')
  const [dateien, setDateien] = useState<File[]>([])
  const [busy, setBusy] = useState(false)
  const [fehler, setFehler] = useState('')
  const [ergebnis, setErgebnis] = useState<DatenuebergabeUpload | null>(null)
  const input = useRef<HTMLInputElement>(null)

  if (isLoading) return <div className="admin-loading"><div className="admin-spinner" /> Laden…</div>
  if (isError || !data) {
    return <div className="admin-form-error" role="alert">Die Datenübergabe liess sich nicht laden.</div>
  }

  const { uebergabe, grenzen, kategorien } = data
  const label = (key: string) => kategorien.find(k => k.key === key)?.label ?? key
  const erhalten = new Set(data.dateien.map(d => d.kategorie))
  const zuGross = dateien.filter(d => d.size > grenzen.max_datei_mb * 1024 * 1024)
  const zuViele = dateien.length > grenzen.max_dateien_je_absenden

  async function absenden() {
    setBusy(true)
    setFehler('')
    setErgebnis(null)
    try {
      const erg = await sendeDateien(kategorie, hinweis.trim(), dateien)
      setErgebnis(erg)
      setDateien([])
      setHinweis('')
      if (input.current) input.current.value = ''
    } catch (err) {
      setFehler(err instanceof Error ? err.message : 'Hochladen fehlgeschlagen')
    } finally {
      setBusy(false)
      await queryClient.invalidateQueries({ queryKey: KEY })
    }
  }

  return (
    <div className="admin-page">
      <div className="admin-page-header">
        <div>
          <div className="admin-page-title">Daten an Werkora</div>
          <div className="admin-page-subtitle">
            Mitarbeiterlisten, Kundenstamm, Preislisten oder Firmendaten direkt an das Werkora-Team
            übergeben — nicht per Mail. Die Dateien liegen in einem eigenen, geschützten Speicher und
            werden nach der Übernahme gelöscht.
          </div>
        </div>
      </div>

      {uebergabe && uebergabe.erwartet.length > 0 && (
        <section className="admin-table-wrap du-abschnitt" aria-label="Was Werkora braucht">
          <div className="admin-section-title">Was wir von euch brauchen</div>
          <ul className="du-checkliste">
            {uebergabe.erwartet.map(k => (
              <li key={k} className={erhalten.has(k) ? 'du-erledigt' : undefined}>
                <span aria-hidden="true">{erhalten.has(k) ? '✓' : '○'}</span> {label(k)}
                <span className="du-stand">{erhalten.has(k) ? 'erhalten' : 'offen'}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="admin-table-wrap du-abschnitt" aria-label="Dateien senden">
        <div className="admin-section-title">Dateien senden</div>
        <div className="du-formular">
          <label>
            <span>Was ist es?</span>
            <select className="admin-input" value={kategorie} onChange={e => setKategorie(e.target.value)}>
              <option value="">Bitte wählen…</option>
              {kategorien.map(k => <option key={k.key} value={k.key}>{k.label}</option>)}
            </select>
          </label>
          <label>
            <span>Dateien (höchstens {grenzen.max_dateien_je_absenden} auf einmal, je {grenzen.max_datei_mb} MB)</span>
            <input ref={input} type="file" multiple accept={grenzen.endungen.join(',')}
              onChange={e => setDateien(Array.from(e.target.files ?? []))} />
          </label>
          <label>
            <span>Hinweis (freiwillig)</span>
            <textarea className="admin-input" rows={2} maxLength={grenzen.max_hinweis} value={hinweis}
              placeholder="z. B. «Spalte D ist der Stundenlohn»" onChange={e => setHinweis(e.target.value)} />
          </label>
        </div>
        <div className="du-hinweis">PDF, Excel, CSV, Word und Bilder. ZIP-Dateien gehen nicht.</div>
        {zuViele && <div className="admin-form-error" role="alert">Bitte höchstens {grenzen.max_dateien_je_absenden} Dateien auf einmal.</div>}
        {zuGross.length > 0 && (
          <div className="admin-form-error" role="alert">
            Zu gross: {zuGross.map(d => d.name).join(', ')} (höchstens {grenzen.max_datei_mb} MB).
          </div>
        )}
        {fehler && <div className="admin-form-error" role="alert">{fehler}</div>}
        {ergebnis && (
          <div className="du-ergebnis" role="status">
            {ergebnis.gespeichert.length > 0 && <div>{ergebnis.gespeichert.length} Datei(en) übergeben. Danke!</div>}
            {ergebnis.abgelehnt.map(a => <div key={a.dateiname} className="du-abgelehnt">{a.dateiname}: {a.grund}</div>)}
          </div>
        )}
        <button type="button" className="admin-btn admin-btn-primary"
          disabled={busy || !kategorie || dateien.length === 0 || zuViele || zuGross.length > 0}
          onClick={() => { void absenden() }}>
          {busy ? 'Wird übergeben…' : 'An Werkora senden'}
        </button>
      </section>

      <section className="admin-table-wrap du-abschnitt" aria-label="Bereits übergeben">
        <div className="admin-section-title">Bereits übergeben</div>
        {data.dateien.length === 0 ? (
          <div className="du-hinweis">Noch nichts übergeben.</div>
        ) : (
          <table className="admin-table">
            <tbody>
              {data.dateien.map(d => (
                <tr key={d.id}>
                  <td>{d.dateiname}{d.hinweis && <div className="du-hinweis">{d.hinweis}</div>}</td>
                  <td className="du-neben">{label(d.kategorie)}</td>
                  <td className="du-neben">{fmtDate(d.created_at)}</td>
                  <td className="du-neben">{groesse(d.groesse_bytes)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <div className="du-hinweis">Falsche Datei geschickt? Melde dich bei uns, wir löschen sie.</div>
      </section>
    </div>
  )
}
