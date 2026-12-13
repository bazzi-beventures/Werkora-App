import { useLayoutEffect, useRef } from 'react'
import type { CSSProperties } from 'react'

// ── Automatisch mitwachsendes Textfeld ─────────────────────────────
// Ersatz für ein einzeiliges <input> in den Positionszeilen: statt lange
// Bezeichnungen abzuschneiden, wächst das Feld mit dem Inhalt in die Höhe,
// sodass der ganze Text sichtbar bleibt. Verhält sich sonst wie ein
// <input class="admin-form-input"> (gleiche Optik, gleiche Flex-Breite).

interface AutoGrowTextareaProps {
  value: string
  onChange: (v: string) => void
  placeholder?: string
  className?: string
  style?: CSSProperties
  title?: string
}

export function AutoGrowTextarea({ value, onChange, placeholder, className, style, title }: AutoGrowTextareaProps) {
  const ref = useRef<HTMLTextAreaElement>(null)

  // Höhe an den Inhalt anpassen: erst auf 'auto' zurücksetzen (sonst schrumpft es
  // beim Löschen nie), dann auf die Inhaltshöhe ziehen. Der Border-Anteil kommt
  // dazu, weil box-sizing:border-box gilt und scrollHeight den Rahmen nicht enthält.
  // useLayoutEffect: noch vor dem Paint, damit es beim ersten Rendern nicht flackert.
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${el.scrollHeight + (el.offsetHeight - el.clientHeight)}px`
  }, [value])

  return (
    <textarea
      ref={ref}
      rows={1}
      className={className ?? 'admin-form-input'}
      value={value}
      placeholder={placeholder}
      title={title}
      onChange={e => onChange(e.target.value)}
      // Keine manuelle Grösse und keine innere Scrollleiste — die Höhe steuert
      // allein der Inhalt. Lange Wörter/Zeilen brechen um statt zu überlaufen.
      style={{ resize: 'none', overflow: 'hidden', whiteSpace: 'pre-wrap', wordBreak: 'break-word', ...style }}
    />
  )
}
