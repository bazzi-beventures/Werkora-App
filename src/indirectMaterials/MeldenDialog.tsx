// «Defekt» oder «Verloren» melden (docs/specs/indirect-materials.md §8): mit Text und
// wahlweise Foto. Die Meldung geht ans Büro und ändert keinen Bestand.
import { useState } from 'react'
import { melde, type MeinGegenstand, type MeldungArt } from '../api/indirectMaterialsMein'

export function MeldenDialog({ gegenstand, onAbbrechen, onGemeldet }: {
  gegenstand: MeinGegenstand
  onAbbrechen: () => void
  onGemeldet: () => void
}) {
  const [art, setArt] = useState<MeldungArt>('defekt')
  const [text, setText] = useState('')
  const [foto, setFoto] = useState<File | null>(null)
  const [busy, setBusy] = useState(false)
  const [fehler, setFehler] = useState('')
  const textFehlt = art === 'defekt' && !text.trim()

  async function senden() {
    setBusy(true)
    setFehler('')
    try {
      await melde(gegenstand.indirect_material_id, art, text, foto)
      onGemeldet()
    } catch (e) {
      setFehler(e instanceof Error ? e.message : 'Melden fehlgeschlagen')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mein-dialog-hinter" role="dialog" aria-modal="true" aria-label={`${gegenstand.bezeichnung} melden`}>
      <div className="mein-dialog">
        <h3>{gegenstand.bezeichnung} melden</h3>
        <div className="mein-wahl">
          {(['defekt', 'verloren'] as const).map(a => (
            <button key={a} type="button" className={art === a ? 'mein-wahl-an' : ''} aria-pressed={art === a}
              onClick={() => setArt(a)}>
              {a === 'defekt' ? 'Defekt' : 'Verloren'}
            </button>
          ))}
        </div>
        <label className="mein-feld">
          {art === 'defekt' ? 'Was ist defekt?' : 'Wo und wann zuletzt gesehen? (freiwillig)'}
          <textarea value={text} onChange={e => setText(e.target.value)} rows={3} maxLength={2000} />
        </label>
        <label className="mein-feld">
          Foto (freiwillig)
          <input type="file" accept="image/*" capture="environment"
            onChange={e => setFoto(e.target.files?.[0] ?? null)} />
        </label>
        {fehler && <p className="mein-fehler" role="alert">{fehler}</p>}
        <div className="mein-dialog-knoepfe">
          <button className="btn-secondary" onClick={onAbbrechen} disabled={busy}>Abbrechen</button>
          <button className="btn-primary" onClick={() => void senden()} disabled={busy || textFehlt}>
            {busy ? 'Wird gesendet…' : 'Melden'}
          </button>
        </div>
      </div>
    </div>
  )
}
