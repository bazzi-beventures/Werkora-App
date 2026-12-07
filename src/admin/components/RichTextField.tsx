import { useEffect, useRef, useState } from 'react'
import { EditorProvider, Editor, Toolbar, BtnBold, BtnItalic, BtnBulletList, BtnNumberedList } from 'react-simple-wysiwyg'
import { mdToHtml, htmlToMd } from './richTextMarkdown'

// WYSIWYG-Editor für formatierbare Offerten-/Rechnungs-Freitexte (Bemerkungen,
// Schlusstext/Disclaimer, Rechnungs-Schlusssatz). Der Nutzer sieht Fett/Kursiv/Listen
// direkt (wie in einer Mail) — KEINE sichtbaren Marker.
//
// Gespeichert wird weiterhin **Markdown** (unverändertes Backend/PDF/Sicherheits-
// Pipeline aus PR #96). Der Editor arbeitet intern mit HTML und konvertiert:
//   laden : Markdown -> HTML  (markdown-it, exakt wie der Backend-`richtext`-Filter)
//   tippen: HTML -> Markdown  (turndown)
// Dadurch bleibt der gespeicherte Wert ungefährlicher Text (kein Stored-HTML/-XSS),
// und Editor-Darstellung = generiertes PDF (beide parsen dasselbe Markdown mit derselben
// markdown-it-Engine). Seit WS-37 auch für die Produktbeschreibung der Offerte — dort
// mit den beiden Mistral-Knöpfen drumherum (SpellcheckTextarea, Prop `rich`).

interface Props {
  value: string
  onChange: (v: string) => void
  placeholder?: string
  rows?: number
}

export function RichTextField({ value, onChange, placeholder, rows = 8 }: Props) {
  // Editor-State ist HTML; Quelle der Wahrheit nach aussen bleibt Markdown (`value`).
  const [html, setHtml] = useState(() => mdToHtml(value))
  // Zuletzt nach aussen gemeldeter Markdown-Wert — unterscheidet "eigene Eingabe"
  // (Echo, kein Reset) von "externer Änderung" (Laden / Checkbox → Reset).
  const lastMdRef = useRef(value)

  useEffect(() => {
    if (value !== lastMdRef.current) {
      lastMdRef.current = value
      setHtml(mdToHtml(value))
    }
  }, [value])

  // Semantische Tags statt <span style="font-weight:bold"> erzwingen — sonst überlebt
  // Fett/Kursiv die Markdown-Serialisierung (turndown) nicht. In jsdom (Tests) ist
  // execCommand nicht implementiert → schlucken.
  useEffect(() => {
    try { document.execCommand('styleWithCSS', false, 'false') } catch { /* jsdom */ }
  }, [])

  function handleChange(e: { target: { value: string } }) {
    const nextHtml = e.target.value
    setHtml(nextHtml)
    const asMd = htmlToMd(nextHtml)
    lastMdRef.current = asMd
    onChange(asMd)
  }

  return (
    <div className="richtext-field">
      <EditorProvider>
        <Editor
          value={html}
          onChange={handleChange}
          placeholder={placeholder}
          containerProps={{ style: { minHeight: rows * 24, background: 'var(--bg, #fff)' } }}
        >
          <Toolbar>
            <BtnBold />
            <BtnItalic />
            <BtnBulletList />
            <BtnNumberedList />
          </Toolbar>
        </Editor>
      </EditorProvider>
      <div style={{ color: 'var(--muted)', fontSize: 12, marginTop: 4 }}>
        Fett, kursiv, Aufzählung und Nummerierung erscheinen genau so im PDF.
      </div>
    </div>
  )
}
