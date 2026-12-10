// Melden und Ändern (docs/specs/indirect-materials.md §8, §14.5): «Defekt» oder «Verloren»
// am Gegenstand, «Defekt» am eigenen Fahrzeug, je mit Text und wahlweise Foto. Eine eigene
// offene Meldung lässt sich ändern (Text, Foto hinzufügen, ersetzen oder entfernen; die Art
// nur zwischen «Defekt» und «Verloren»). Die Meldung geht ans Büro und ändert keinen Bestand.
import { useState } from 'react'
import {
  aendereMeldung, melde, meineMeldungFotoUrl,
  type MeineMeldung, type MeinFahrzeug, type MeinGegenstand, type MeldungArt,
} from '../api/indirectMaterialsMein'
import { MELDUNG_ART, artWaehlbar, fahrzeugName } from './meinModell'

export type MeldenZiel =
  | { art: 'gegenstand'; g: MeinGegenstand }
  | { art: 'fahrzeug'; f: MeinFahrzeug }
  | { art: 'aendern'; m: MeineMeldung }

const TEXT_PFLICHT: ReadonlySet<MeldungArt> = new Set(['defekt', 'mangel', 'einwand'])

function titel(z: MeldenZiel): string {
  if (z.art === 'gegenstand') return `${z.g.bezeichnung} melden`
  if (z.art === 'fahrzeug') return `${fahrzeugName(z.f)} melden`
  return 'Meldung ändern'
}

export function MeldenDialog({ ziel, onAbbrechen, onGemeldet }: {
  ziel: MeldenZiel
  onAbbrechen: () => void
  /** Nach Melden oder Ändern, mit der Art (für den Satz danach). */
  onGemeldet: (art: MeldungArt, geaendert: boolean) => void
}) {
  const alt = ziel.art === 'aendern' ? ziel.m : null
  const [art, setArt] = useState<MeldungArt>(alt?.art ?? 'defekt')
  const [text, setText] = useState(alt?.text ?? '')
  const [foto, setFoto] = useState<File | null>(null)
  const [fotoWeg, setFotoWeg] = useState(false)
  const [busy, setBusy] = useState(false)
  const [fehler, setFehler] = useState('')
  const textFehlt = TEXT_PFLICHT.has(art) && !text.trim()
  const wahl = ziel.art === 'gegenstand' || (alt !== null && artWaehlbar(alt))

  async function senden() {
    setBusy(true)
    setFehler('')
    try {
      if (ziel.art === 'aendern') {
        await aendereMeldung(ziel.m.id, { art, text, foto, fotoEntfernen: fotoWeg && !foto })
      } else {
        const wo = ziel.art === 'gegenstand' ? { materialId: ziel.g.indirect_material_id } : { vehicleId: ziel.f.id }
        await melde(wo, art, text, foto)
      }
      onGemeldet(art, ziel.art === 'aendern')
    } catch (e) {
      setFehler(e instanceof Error ? e.message : 'Melden fehlgeschlagen')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mein-dialog-hinter" role="dialog" aria-modal="true" aria-label={titel(ziel)}>
      <div className="mein-dialog">
        <h3>{titel(ziel)}</h3>
        {alt && <div className="mein-leise">{alt.bezeichnung}</div>}
        {wahl ? (
          <div className="mein-wahl">
            {(['defekt', 'verloren'] as const).map(a => (
              <button key={a} type="button" className={art === a ? 'mein-wahl-an' : ''} aria-pressed={art === a}
                onClick={() => setArt(a)}>
                {MELDUNG_ART[a]}
              </button>
            ))}
          </div>
        ) : (
          <div className="mein-leise">Art: {MELDUNG_ART[art]}</div>
        )}
        <label className="mein-feld">
          {art === 'verloren' || art === 'fehlt' ? 'Wo und wann zuletzt gesehen? (freiwillig)' : 'Was ist defekt?'}
          <textarea value={text} onChange={e => setText(e.target.value)} rows={3} maxLength={2000} />
        </label>
        {alt?.hat_foto && !foto && (
          <div className="mein-leise">
            {fotoWeg ? 'Das Foto wird entfernt. ' : <><a href={meineMeldungFotoUrl(alt.id)} target="_blank" rel="noreferrer">Foto ansehen</a>{' · '}</>}
            <button type="button" className="mein-link" onClick={() => setFotoWeg(w => !w)}>
              {fotoWeg ? 'Doch behalten' : 'Foto entfernen'}
            </button>
          </div>
        )}
        <label className="mein-feld">
          {alt?.hat_foto ? 'Foto ersetzen (freiwillig)' : 'Foto (freiwillig)'}
          <input type="file" accept="image/*" capture="environment"
            onChange={e => setFoto(e.target.files?.[0] ?? null)} />
        </label>
        {fehler && <p className="mein-fehler" role="alert">{fehler}</p>}
        <div className="mein-dialog-knoepfe">
          <button className="btn-secondary" onClick={onAbbrechen} disabled={busy}>Abbrechen</button>
          <button className="btn-primary" onClick={() => void senden()} disabled={busy || textFehlt}>
            {busy ? 'Wird gesendet…' : alt ? 'Speichern' : 'Melden'}
          </button>
        </div>
      </div>
    </div>
  )
}
