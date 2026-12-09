// Eine Inventur ausfüllen (docs/specs/indirect-materials.md §9) — in der Monteur-App unter
// «Mein Fahrzeug» und im Büro im Dialog der Inventur. Zeile für Zeile der Soll-Liste:
// vorhanden, fehlt oder defekt, bei Mengen die Ist-Zahl; dazu «Zusätzlich gefunden» mit
// Freitext. Zwischenspeichern geht jederzeit, Einreichen erst, wenn jede Zeile gezählt
// ist. Einreichen ändert nichts am Bestand. Gesperrt (offline) statt abgelehnt.
import { useState } from 'react'
import type { InventurErfassung } from '../api/indirectMaterialsMein'
import {
  BEFUND_TEXT, EINZEL_BEFUNDE, offeneZeilen, sollText, startStand, weichtAb, zuErfassung,
} from './inventurModell'
import type { FundZeile, ZaehlPosition, Zaehlstand } from './inventurModell'
import './inventurZaehlen.css'

export function InventurZaehlen({ positionen, funde, gesperrt, gesperrtText, onSpeichern }: {
  positionen: ZaehlPosition[]
  funde: { bezeichnung: string; ist_menge: number | null; notiz: string | null }[]
  /** Offline oder ohne Recht: nichts lässt sich speichern. */
  gesperrt: boolean
  gesperrtText?: string
  onSpeichern: (body: InventurErfassung) => Promise<void>
}) {
  const [stand, setStand] = useState<Zaehlstand>(() => startStand(positionen))
  const [fundliste, setFundliste] = useState<FundZeile[]>(() => funde.map(f => ({
    bezeichnung: f.bezeichnung, ist: f.ist_menge != null ? String(f.ist_menge) : '1', notiz: f.notiz ?? '',
  })))
  const [busy, setBusy] = useState(false)
  const [fehler, setFehler] = useState('')
  const offen = offeneZeilen(positionen, stand)

  const setze = (id: string, teil: Partial<Zaehlstand[string]>) =>
    setStand(alt => ({ ...alt, [id]: { ...alt[id], ...teil } }))
  const setzeFund = (i: number, teil: Partial<FundZeile>) =>
    setFundliste(alt => alt.map((f, j) => (j === i ? { ...f, ...teil } : f)))

  async function speichern(einreichen: boolean) {
    setBusy(true)
    setFehler('')
    try {
      await onSpeichern(zuErfassung(positionen, stand, fundliste, einreichen))
    } catch (e) {
      setFehler(e instanceof Error ? e.message : 'Speichern fehlgeschlagen')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="iz">
      {positionen.length === 0 && <p className="iz-leise">Laut Bestand liegt hier nichts. Was du findest, trägst du unten ein.</p>}
      <ul className="iz-liste">
        {positionen.map(p => {
          const z = stand[p.id]
          const unter = sollText(p)
          return (
            <li key={p.id} className={`iz-zeile${weichtAb(p, z) ? ' iz-ab' : ''}`}>
              <div className="iz-text">
                <div>{p.bezeichnung}</div>
                {unter && <div className="iz-leise">{unter}</div>}
              </div>
              {p.fuehrung === 'einzeln' ? (
                <div className="iz-wahl" role="group" aria-label={p.bezeichnung}>
                  {EINZEL_BEFUNDE.map(b => (
                    <button key={b} type="button" disabled={gesperrt} aria-pressed={z?.befund === b}
                      className={z?.befund === b ? `iz-an iz-${b}` : undefined}
                      onClick={() => setze(p.id, { befund: z?.befund === b ? null : b })}>
                      {BEFUND_TEXT[b]}
                    </button>
                  ))}
                </div>
              ) : (
                <input className="iz-zahl" inputMode="decimal" aria-label={`Ist ${p.bezeichnung}`}
                  placeholder={`Soll ${p.soll_menge}`} disabled={gesperrt} value={z?.ist ?? ''}
                  onChange={e => setze(p.id, { ist: e.target.value })} />
              )}
              {weichtAb(p, z) && (
                <input className="iz-notiz" placeholder="Bemerkung (freiwillig)" disabled={gesperrt}
                  aria-label={`Bemerkung ${p.bezeichnung}`} value={z?.notiz ?? ''} maxLength={500}
                  onChange={e => setze(p.id, { notiz: e.target.value })} />
              )}
            </li>
          )
        })}
      </ul>

      <h4 className="iz-titel">Zusätzlich gefunden</h4>
      {fundliste.map((f, i) => (
        <div key={i} className="iz-fund">
          <input placeholder="Was?" aria-label="Fund" value={f.bezeichnung} maxLength={200} disabled={gesperrt}
            onChange={e => setzeFund(i, { bezeichnung: e.target.value })} />
          <input className="iz-zahl" inputMode="decimal" aria-label="Menge Fund" value={f.ist} disabled={gesperrt}
            onChange={e => setzeFund(i, { ist: e.target.value })} />
          <button type="button" aria-label="Fund entfernen" disabled={gesperrt}
            onClick={() => setFundliste(alt => alt.filter((_, j) => j !== i))}>×</button>
        </div>
      ))}
      <button type="button" className="iz-plus" disabled={gesperrt}
        onClick={() => setFundliste(alt => [...alt, { bezeichnung: '', ist: '1', notiz: '' }])}>
        + Etwas gefunden
      </button>

      {gesperrt ? (
        <p className="iz-gesperrt">{gesperrtText ?? 'Speichern geht nur mit Verbindung.'}</p>
      ) : (
        <div className="iz-knoepfe">
          <button type="button" className="iz-zweit" disabled={busy} onClick={() => void speichern(false)}>
            Zwischenspeichern
          </button>
          <button type="button" className="iz-haupt" disabled={busy || offen > 0} onClick={() => void speichern(true)}>
            {offen > 0 ? `Noch ${offen} offen` : busy ? 'Wird gespeichert…' : 'Einreichen'}
          </button>
        </div>
      )}
      {fehler && <p className="iz-fehler" role="alert">{fehler}</p>}
    </div>
  )
}
