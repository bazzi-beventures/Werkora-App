import { useEffect, useRef } from 'react'

/** Ein offenes Aufgaben-Board lädt alle 5 Minuten still nach und sofort bei der
 *  Rückkehr in die App (am Handy: aus dem Hintergrund geholt). Der Server gleicht
 *  die Auto-Karten im selben Takt ab (Job `aufgaben_abgleich`, Spec
 *  aufgaben-kanban-board.md §15.2). Versteckt oder offline wird nicht geladen. */
export const BOARD_NACHLADEN_MS = 5 * 60_000

export function useBoardNachladen(nachladen: () => void, ms = BOARD_NACHLADEN_MS): void {
  const aktuell = useRef(nachladen)
  useEffect(() => { aktuell.current = nachladen })
  useEffect(() => {
    const wennSichtbar = () => {
      if (document.visibilityState === 'visible' && navigator.onLine !== false) aktuell.current()
    }
    const timer = window.setInterval(wennSichtbar, ms)
    document.addEventListener('visibilitychange', wennSichtbar)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', wennSichtbar)
    }
  }, [ms])
}
