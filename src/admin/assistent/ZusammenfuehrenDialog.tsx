import { useState } from 'react'
import { zusammenfuehren, type Art, type Ergebnis } from '../../api/datenpflege'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { wertText, ziehtUmText } from './datenpflegeLogik'
import { pflegeNeuLaden, useVorschau } from './useDatenpflege'

/**
 * Bestätigung vor dem Zusammenführen — docs/specs/assistent-datenpflege.md §4. Zeigt,
 * was bleibt, was ergänzt wird, was umzieht (beim Projekt: Dateien, Kommentare,
 * Termine, Rapporte … ins Hauptprojekt) und lässt bei echten Unterschieden wählen.
 */

interface Props {
  art: Art
  bleibt: string
  geht: string
  onAbbrechen: () => void
  onFertig: (e: Ergebnis) => void
}

export default function ZusammenfuehrenDialog({ art, bleibt, geht, onAbbrechen, onFertig }: Props) {
  const v = useVorschau(art, bleibt, geht)
  const [wahl, setWahl] = useState<Record<string, 'bleibt' | 'geht'>>({})
  const [busy, setBusy] = useState(false)
  const [fehler, setFehler] = useState<string | null>(null)
  const was = art === 'projekt' ? 'Projekte' : 'Kunden'

  async function los() {
    setBusy(true)
    setFehler(null)
    try {
      const e = await zusammenfuehren(art, bleibt, geht, wahl)
      void pflegeNeuLaden()
      onFertig(e)
    } catch (ex) {
      setFehler(ex instanceof Error && ex.message ? ex.message : 'Zusammenführen ging nicht.')
      setBusy(false)
    }
  }

  let inhalt: React.ReactNode
  if (v.isPending) inhalt = <div className="as-muted">Lädt die Vorschau…</div>
  else if (v.isError) {
    inhalt = <div className="as-hinweis" role="alert">{v.error instanceof Error ? v.error.message : 'Vorschau nicht geladen.'}</div>
  } else {
    const d = v.data
    inhalt = (
      <div className="dp-vorschau">
        <p>
          <strong>{d.bleibt.titel}</strong> {art === 'projekt' ? 'ist das Hauptprojekt und bleibt' : 'bleibt'}.{' '}
          <strong>{d.geht.titel}</strong> wird archiviert und auf {art === 'projekt' ? 'das Hauptprojekt' : 'diesen Kunden'} verwiesen.
        </p>
        <p>{ziehtUmText(art, d.zieht_um, d.bleibt.titel)}</p>
        {d.unterschiede.length > 0 && (
          <fieldset className="dp-unterschiede">
            <legend>Unterschiedliche Angaben — welche gilt?</legend>
            {d.unterschiede.map(u => (
              <div key={u.feld} className="dp-feld" role="radiogroup" aria-label={u.label}>
                <span className="dp-feld-label">{u.label}</span>
                {(['bleibt', 'geht'] as const).map(seite => (
                  <label key={seite}>
                    <input type="radio" name={`dp-${u.feld}`} checked={(wahl[u.feld] ?? 'bleibt') === seite}
                           onChange={() => setWahl(w => ({ ...w, [u.feld]: seite }))} />
                    {wertText(u[seite])}
                  </label>
                ))}
              </div>
            ))}
          </fieldset>
        )}
        {d.ergaenzt.length > 0 && (
          <p className="as-muted">Ergänzt bzw. zusammengelegt: {d.ergaenzt.map(e => e.label).join(', ')}.</p>
        )}
        {d.hinweise.map(h => <div key={h} className="as-hinweis">{h}</div>)}
        <p className="as-muted">Nichts wird gelöscht. Im Protokoll lässt sich das 90 Tage lang rückgängig machen.</p>
      </div>
    )
  }

  return (
    <ConfirmDialog title={`${was} zusammenführen`} message="" warning={fehler}
                   confirmLabel="Zusammenführen" busy={busy} busyLabel="Führt zusammen…"
                   confirmDisabled={!v.isSuccess} maxWidth={640} scrollable
                   onConfirm={() => void los()} onCancel={onAbbrechen}>
      {inhalt}
    </ConfirmDialog>
  )
}
