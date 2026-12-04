// Spaltentitel über den Eingabefeldern einer Positionszeile (Offerte, Rapport).
//
// Die Felder trugen ihren Namen nur als Placeholder — sobald eine Zahl drinsteht,
// war nicht mehr zu sehen, ob 290.73 der EK oder der Preis ist. Der Titel steht
// in der ersten Zeile über jedem Feld und wirkt so als Spaltenkopf; die Folgezeilen
// haben dieselben Breiten und stehen darunter. Auf dem Handy werden die Zeilen zum
// 2-Spalten-Raster (mobile.css) — dort trägt jede Zeile ihre Titel selbst.

import type { CSSProperties, ReactNode } from 'react'
import './zeilenFeld.css'

export function ZeilenFeld({ titel, kopf, style, className, children }: {
  titel: string
  /** true in der ersten Zeile: der Titel ist dort der Spaltenkopf. */
  kopf: boolean
  /** Flex-Anteil und Mindestbreite, die vorher am Feld selbst standen. */
  style?: CSSProperties
  className?: string
  children: ReactNode
}) {
  return (
    <div className={className ? `zeilen-feld ${className}` : 'zeilen-feld'} style={style}>
      <span className={kopf ? 'zeilen-feld-titel' : 'zeilen-feld-titel zeilen-feld-titel-folge'} aria-hidden="true">
        {titel}
      </span>
      {children}
    </div>
  )
}
