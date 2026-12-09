import { useState } from 'react'
import { createPortal } from 'react-dom'
import type { BildAuswahl } from './useBildEinfuegen'
import './bildFeld.css'

/** Foto-Feld eines Stammsatzes; Zustand und Strg+V in `useBildEinfuegen`. */

export function BildFeld({ bild, alt, label = 'Bild' }: { bild: BildAuswahl; alt: string; label?: string }) {
  const [gross, setGross] = useState(false)
  const onPick = (e: React.ChangeEvent<HTMLInputElement>) => bild.waehle(e.target.files?.[0] ?? null)
  const waehler = (text: string) => (
    <label className="admin-btn admin-btn-secondary admin-btn-sm bild-feld-knopf">
      {text}
      <input type="file" accept="image/*" onChange={onPick} hidden />
    </label>
  )
  return (
    <div className="admin-form-group">
      <label className="admin-form-label">{label}</label>
      {bild.vorschau ? (
        <div className="bild-feld">
          <img src={bild.vorschau} alt={alt} title="Zum Vergrössern klicken"
            className="bild-feld-vorschau" onClick={() => setGross(true)} />
          <div className="bild-feld-knoepfe">
            {waehler('Ändern')}
            <button type="button" className="admin-btn admin-btn-secondary admin-btn-sm" onClick={bild.entferne}>Entfernen</button>
          </div>
        </div>
      ) : waehler('Bild wählen…')}
      <div className="admin-form-hint">JPEG/PNG/WebP — wird automatisch verkleinert (max. ~1024 px). Bild aus der Zwischenablage mit Strg+V einfügen.</div>
      {/* Ins body, damit kein Modal-Rahmen (overflow, transform) die Vollansicht beschneidet. */}
      {gross && bild.vorschau && createPortal(
        <div className="bild-feld-gross" onClick={() => setGross(false)}>
          <img src={bild.vorschau} alt={alt} />
        </div>,
        document.body,
      )}
    </div>
  )
}
