import type { ReactNode } from 'react'
import './kpiKachel.css'

/**
 * Was eine Zahl über 0 bedeutet. Die Farbe folgt dieser Aussage und nicht der
 * Rubrik — sonst leuchtet «Rechnungen überfällig: 0» so rot wie drei wirklich
 * überfällige:
 *
 * - `info`     — Stand, kein Auftrag (eingestempelt, Rechnungen unterwegs)
 * - `pendent`  — wartet auf eine Handlung
 * - `kritisch` — überfällig oder verloren
 */
export type KachelTon = 'info' | 'pendent' | 'kritisch'

interface Props {
  label: string
  /** `null` = noch nicht geladen oder nicht lesbar: «—» statt einer Zahl. */
  value: number | null
  ton: KachelTon
  icon: ReactNode
  onClick: () => void
}

/**
 * Eine Zeile der Dashboard-Übersicht. Bei 0 (und «—») tritt sie zurück, damit
 * auffällt, wo etwas ansteht; den Ton trägt sie erst mit einer Zahl über 0.
 */
export function KpiKachel({ label, value, ton, icon, onClick }: Props) {
  const zustand = value ? `kpi-kachel--${ton}` : 'kpi-kachel--ruhig'
  return (
    <button type="button" className={`kpi-kachel ${zustand}`} onClick={onClick}>
      <span className="kpi-kachel-icon" aria-hidden="true">{icon}</span>
      <span className="kpi-kachel-label">{label}</span>
      <span className="kpi-kachel-wert">{value ?? '—'}</span>
    </button>
  )
}
