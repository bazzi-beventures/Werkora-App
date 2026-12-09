import { useCallback, useEffect, useState } from 'react'

/**
 * Foto eines Stammsatzes wählen oder per Strg+V aus der Zwischenablage einfügen.
 *
 * Geteilt zwischen Katalogmaterial und Indirect Materials (Werkzeug, Fahrzeug;
 * docs/specs/indirect-materials.md §6.2: «anlegen wie Katalogmaterial»). Die Auswahl
 * bleibt im Dialog, bis gespeichert wird: der Stammsatz muss zuerst existieren, erst
 * dann lädt der Aufrufer `datei` hoch bzw. löscht, wenn `entfernen` gesetzt ist.
 */
export interface BildAuswahl {
  /** Neu gewählte Datei, noch nicht hochgeladen. */
  datei: File | null
  /** Was das Feld zeigt: die neue Auswahl oder die signierte URL des bestehenden Fotos. */
  vorschau: string | null
  /** Das bestehende Foto soll beim Speichern gelöscht werden. */
  entfernen: boolean
  waehle: (f: File | null) => void
  entferne: () => void
}

export function useBildEinfuegen(startUrl: string | null, hatteBild: boolean): BildAuswahl {
  const [datei, setDatei] = useState<File | null>(null)
  const [vorschau, setVorschau] = useState<string | null>(startUrl)
  const [entfernen, setEntfernen] = useState(false)

  const waehle = useCallback((f: File | null) => {
    if (!f || !f.type.startsWith('image/')) return
    setDatei(f)
    setEntfernen(false)
    setVorschau(URL.createObjectURL(f))
  }, [])

  // Strg+V, solange der Dialog offen ist (Screenshot oder kopiertes Bild).
  // Ergänzt die Datei-Auswahl, ersetzt sie nicht.
  useEffect(() => {
    function onPaste(e: ClipboardEvent) {
      const item = Array.from(e.clipboardData?.items ?? []).find(i => i.type.startsWith('image/'))
      const f = item?.getAsFile()
      if (f) { e.preventDefault(); waehle(f) }
    }
    document.addEventListener('paste', onPaste)
    return () => document.removeEventListener('paste', onPaste)
  }, [waehle])

  const entferne = useCallback(() => {
    setDatei(null)
    setVorschau(null)
    setEntfernen(hatteBild)  // nur löschen, wenn vorher ein Bild da war
  }, [hatteBild])

  return { datei, vorschau, entfernen, waehle, entferne }
}
