// Bestehende Werkzeugliste übernehmen (Spec §6.2, Muster Material-Import): Datei
// wählen → Spalten zuordnen → Vorschau → übernehmen. Ohne Import scheitert das Modul
// an der Ersterfassung.
import { useState } from 'react'
import { importiereIm, leseImImportSpalten } from '../../api/admin/indirectMaterials'
import type { ImImportErgebnis, ImImportSpalten } from '../../api/admin/indirectMaterials'
import { queryClient } from '../../shared/queryClient'
import { backdropCloseProps } from '../../shared/backdropClose'
import { IM_KEY } from './imModell'

export function ImportDialog({ onClose }: { onClose: () => void }) {
  const [datei, setDatei] = useState<File | null>(null)
  const [spalten, setSpalten] = useState<ImImportSpalten | null>(null)
  const [zuordnung, setZuordnung] = useState<Record<string, string | null>>({})
  const [vorschau, setVorschau] = useState<ImImportErgebnis | null>(null)
  const [ergebnis, setErgebnis] = useState<ImImportErgebnis | null>(null)
  const [laeuft, setLaeuft] = useState(false)
  const [fehler, setFehler] = useState('')

  async function schritt<T>(f: () => Promise<T>, dann: (t: T) => void) {
    setLaeuft(true)
    setFehler('')
    try { dann(await f()) } catch (e) {
      setFehler(e instanceof Error ? e.message : 'Fehler beim Import')
    } finally { setLaeuft(false) }
  }

  function waehle(f: File | null) {
    if (!f) return
    setDatei(f)
    setVorschau(null)
    setErgebnis(null)
    void schritt(() => leseImImportSpalten(f), s => { setSpalten(s); setZuordnung(s.zuordnung) })
  }

  function ordneZu(feld: string, spalte: string) {
    setZuordnung(z => ({ ...z, [feld]: spalte || null }))
    setVorschau(null)
  }

  const fertig = ergebnis?.uebernommen
  const fehlerListe = (ergebnis ?? vorschau)?.fehler ?? []
  const uebersprungen = (ergebnis ?? vorschau)?.uebersprungen ?? []

  return (
    <div className="admin-modal-overlay" {...backdropCloseProps(onClose)}>
      <div className="admin-modal admin-modal-lg" onClick={e => e.stopPropagation()}>
        <div className="admin-modal-header">
          <div className="admin-modal-title">Werkzeugliste importieren</div>
          <button className="admin-modal-close" onClick={onClose}>×</button>
        </div>
        <div className="admin-modal-body">
          {fehler && <div className="admin-form-error">{fehler}</div>}
          {fertig ? (
            <div className="im-block">
              <strong>{ergebnis.angelegt} Stück übernommen.</strong>
              {ergebnis.neue_fahrzeuge.length > 0 && <div>Neu angelegte Fahrzeuge: {ergebnis.neue_fahrzeuge.join(', ')}</div>}
            </div>
          ) : (
            <>
              <div className="admin-form-group">
                <label className="admin-form-label">Datei (Excel .xlsx oder CSV)</label>
                <input type="file" accept=".xlsx,.csv" disabled={laeuft} onChange={e => waehle(e.target.files?.[0] ?? null)} />
                <div className="admin-form-hint">Erste Zeile = Überschriften. Gebraucht wird nur die Bezeichnung; Kategorie, Inventar- und Seriennummer, Hersteller, Typ, Menge und Fahrzeug sind freiwillig. Mit Seriennummer oder Inventarnummer wird ein Einzelstück daraus, ab Menge 2 ein Mengenartikel.</div>
              </div>
              {spalten && (
                <div className="im-block">
                  <div className="admin-section-title">Spalten zuordnen ({spalten.zeilen} Zeilen)</div>
                  <div className="im-zuordnung">
                    {spalten.felder.map(fd => (
                      <label key={fd.key} className="im-zuordnung-zeile">
                        <span>{fd.label}{fd.required ? ' *' : ''}</span>
                        <select className="admin-form-select" value={zuordnung[fd.key] ?? ''} onChange={e => ordneZu(fd.key, e.target.value)}>
                          <option value="">— nicht übernehmen —</option>
                          {spalten.spalten.map(sp => <option key={sp} value={sp}>{sp}</option>)}
                        </select>
                      </label>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
          {vorschau && !fertig && (
            <div className="im-block">
              <div className="admin-section-title">Vorschau</div>
              <div>{vorschau.gueltig - vorschau.uebersprungen.length} Stück werden angelegt.</div>
              {vorschau.neue_fahrzeuge.length > 0 && <div>Neue Fahrzeuge: {vorschau.neue_fahrzeuge.join(', ')}</div>}
            </div>
          )}
          {(fehlerListe.length > 0 || uebersprungen.length > 0) && (
            <ul className="im-import-fehler">
              {[...fehlerListe, ...uebersprungen].slice(0, 50).map(f => <li key={`${f.zeile}-${f.grund}`}>Zeile {f.zeile}: {f.grund}</li>)}
            </ul>
          )}
        </div>
        <div className="admin-modal-footer">
          <button className="admin-btn admin-btn-secondary" onClick={onClose}>{fertig ? 'Schliessen' : 'Abbrechen'}</button>
          {!fertig && datei && spalten && (vorschau ? (
            <button className="admin-btn admin-btn-primary" disabled={laeuft || vorschau.gueltig === 0}
              onClick={() => void schritt(() => importiereIm(datei, zuordnung, true), r => {
                setErgebnis(r)
                void queryClient.invalidateQueries({ queryKey: IM_KEY })
              })}>
              {laeuft ? 'Übernehmen…' : 'Übernehmen'}
            </button>
          ) : (
            <button className="admin-btn admin-btn-primary" disabled={laeuft || !zuordnung.bezeichnung}
              onClick={() => void schritt(() => importiereIm(datei, zuordnung, false), setVorschau)}>
              {laeuft ? 'Prüfen…' : 'Vorschau'}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
