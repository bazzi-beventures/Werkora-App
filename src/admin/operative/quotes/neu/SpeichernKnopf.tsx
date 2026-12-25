import type { ReactNode } from 'react'

/** Speichern-Knopf beider Offerten-Masken — gesperrt, solange eine Lieferanten-PDF
 *  gelesen wird: das Ergebnis käme sonst in eine bereits geschlossene Maske. */
export function SpeichernKnopf({ saving, savingText, pdfLiest, onClick, children }: {
  saving: boolean
  savingText: string
  pdfLiest: boolean
  onClick: () => void
  children: ReactNode
}) {
  let text = children
  if (saving) text = savingText
  else if (pdfLiest) text = 'PDF wird gelesen…'
  return (
    <button className="admin-btn admin-btn-primary" onClick={onClick} disabled={saving || pdfLiest}>{text}</button>
  )
}
