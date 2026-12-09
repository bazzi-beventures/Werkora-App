// Bausteine, die Werkzeug- und Fahrzeugdialog teilen: Ortswahl, Dokumente
// (Drag & Drop, Spec §6.3) und der Verlauf aus dem Journal.
import { useState } from 'react'
import {
  imDateiUrl, ladeImDateienHoch, loescheImDatei,
} from '../../api/admin/indirectMaterials'
import type { ImBewegung, ImBezug, ImDatei, ImFahrzeug, ImPerson } from '../../api/admin/indirectMaterials'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { BEWEGUNGS_GRUENDE, datumZeit, menge, ortGruppen } from './imModell'

export function OrtSelect({ wert, onChange, fahrzeuge, personen, label, ohne }: {
  wert: string
  onChange: (wert: string) => void
  fahrzeuge: ImFahrzeug[]
  personen: ImPerson[]
  label: string
  /** Ein Ort, der nicht wählbar sein soll (beim Umbuchen der Ausgangsort). */
  ohne?: string
}) {
  return (
    <select className="admin-form-select" aria-label={label} value={wert} onChange={e => onChange(e.target.value)}>
      {ortGruppen(fahrzeuge, personen, wert).map(g => {
        const optionen = g.optionen.filter(o => o.wert !== ohne).map(o => (
          <option key={o.wert} value={o.wert}>{o.label}</option>
        ))
        return g.label ? <optgroup key={g.label} label={g.label}>{optionen}</optgroup> : optionen
      })}
    </select>
  )
}

function groesse(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`
}

/** Dateien auf die Fläche ziehen oder wählen: Fahrzeugausweis, Prüfprotokoll,
 *  Rechnung, Abgabebestätigung auf Papier. PDF, Bilder, Word bis 20 MB. */
export function DokumenteFeld({ bezug, bezugId, dateien, onGeaendert }: {
  bezug: ImBezug
  bezugId: string
  dateien: ImDatei[]
  onGeaendert: () => void
}) {
  const [ueber, setUeber] = useState(false)
  const [laedt, setLaedt] = useState(false)
  const [fehler, setFehler] = useState('')
  const [loeschen, setLoeschen] = useState<ImDatei | null>(null)

  async function hoch(liste: File[]) {
    if (!liste.length) return
    setLaedt(true)
    setFehler('')
    try {
      await ladeImDateienHoch(bezug, bezugId, liste)
      onGeaendert()
    } catch (e) {
      setFehler(e instanceof Error ? e.message : 'Hochladen fehlgeschlagen')
    } finally {
      setLaedt(false)
    }
  }

  async function weg(d: ImDatei) {
    try {
      await loescheImDatei(d.id)
      onGeaendert()
    } catch (e) {
      setFehler(e instanceof Error ? e.message : 'Löschen fehlgeschlagen')
    } finally {
      setLoeschen(null)
    }
  }

  return (
    <div className="im-block">
      <div className="admin-section-title">Dokumente</div>
      {fehler && <div className="admin-form-error">{fehler}</div>}
      <label
        className={`im-ablage${ueber ? ' im-ablage-aktiv' : ''}`}
        onDragOver={e => { e.preventDefault(); if (!laedt) setUeber(true) }}
        onDragLeave={() => setUeber(false)}
        onDrop={e => { e.preventDefault(); setUeber(false); if (!laedt) void hoch(Array.from(e.dataTransfer.files)) }}
      >
        {laedt ? 'Wird hochgeladen…' : ueber ? 'Loslassen zum Ablegen' : 'Dateien hierher ziehen oder klicken (PDF, Bilder, Word, bis 20 MB)'}
        <input type="file" multiple hidden disabled={laedt}
          accept=".pdf,.jpg,.jpeg,.png,.webp,.heic,.doc,.docx"
          onChange={e => { void hoch(Array.from(e.target.files ?? [])); e.target.value = '' }} />
      </label>
      {dateien.length > 0 && (
        <ul className="im-dateien">
          {dateien.map(d => (
            <li key={d.id}>
              <a href={imDateiUrl(d.id)} target="_blank" rel="noopener noreferrer">{d.dateiname}</a>
              <span className="im-leise">{groesse(d.groesse_bytes)} · {datumZeit(d.created_at)}</span>
              <button type="button" className="admin-btn admin-btn-secondary admin-btn-sm" onClick={() => setLoeschen(d)}>Löschen</button>
            </li>
          ))}
        </ul>
      )}
      {loeschen && (
        <ConfirmDialog
          title="Dokument löschen?"
          message={<>«{loeschen.dateiname}» wird gelöscht.</>}
          confirmLabel="Löschen"
          variant="danger"
          onConfirm={() => void weg(loeschen)}
          onCancel={() => setLoeschen(null)}
        />
      )}
    </div>
  )
}

/** Verlauf aus dem Journal; am Fahrzeug mit der Bezeichnung des Stücks. */
export function Verlauf({ bewegungen, mitBezeichnung }: { bewegungen: ImBewegung[]; mitBezeichnung?: boolean }) {
  return (
    <div className="im-block">
      <div className="admin-section-title">Verlauf</div>
      {bewegungen.length === 0 ? (
        <div className="im-leise">Noch keine Bewegungen.</div>
      ) : (
        <ul className="im-verlauf">
          {bewegungen.map(b => (
            <li key={b.id}>
              <span className="im-leise">{datumZeit(b.created_at)}</span>
              <span>
                {mitBezeichnung && <strong>{b.bezeichnung} · </strong>}
                {BEWEGUNGS_GRUENDE[b.grund] ?? b.grund}
                {b.menge !== 1 && ` · ${menge(b.menge)}`}
                {(b.von_name || b.nach_name) && ` · ${b.von_name ?? '—'} → ${b.nach_name ?? '—'}`}
                {b.notiz && <span className="im-leise"> · {b.notiz}</span>}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
