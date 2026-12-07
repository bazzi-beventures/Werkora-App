// Der Screen der Mitarbeiter-App und sein Verlauf — Zustand und die beiden Wege,
// ihn zu ändern. Aus App.tsx gezogen (Charge U Punkt 3). Die Effekte, die den
// Browser-Verlauf anfassen, stehen in useZurueckKnopf.ts: sie müssen NACH dem
// Abholen der Deep-Links laufen (usePushMeldungen), weil jene den Hash per
// replaceState entfernen — ein pushState davor legte die Adresse mit Hash in den
// Verlauf, und der erste Zurück-Druck holte sie wieder hervor.
import { useCallback, useEffect, useRef, useState } from 'react'
import { advance } from '../shared/navHistory'
import type { Screen } from '../App'

export function useNavigation() {
  const [screen, setScreen] = useState<Screen>('loading')
  // Besuchte Screens ohne den aktuellen — der Zurück-Knopf läuft ihn ab.
  const [navHistory, setNavHistory] = useState<Screen[]>([])
  const screenRef = useRef(screen)
  const navHistoryRef = useRef(navHistory)

  // Keep refs in sync so the popstate handler always sees the latest state
  useEffect(() => { screenRef.current = screen }, [screen])
  useEffect(() => { navHistoryRef.current = navHistory }, [navHistory])

  // Navigieren MIT Verlauf: der verlassene Screen wird gemerkt, damit der
  // Zurück-Knopf dorthin zurückführt. Jeder Nav-Callback geht hierüber.
  //
  // `screenRef` statt `screen` im Updater: `go` soll eine stabile Referenz
  // bleiben (sonst hängt an jedem Screenwechsel die halbe JSX an neuen
  // Callbacks). Der Ref trägt beim Aufruf noch den alten Screen — genau den,
  // der in den Verlauf gehört.
  const go = useCallback((next: Screen) => {
    setNavHistory(h => advance(h, screenRef.current, next))
    setScreen(next)
  }, [])

  // Navigieren OHNE Verlauf — für Wechsel, hinter die es kein Zurück gibt:
  // An-/Abmelden, abgelaufene Sitzung, und die Modul-Wächter im Render (ein
  // Screen, der einen sofort wieder hinauswirft, darf nicht im Verlauf landen —
  // sonst führt Zurück in eine Schleife).
  const resetTo = useCallback((next: Screen) => {
    setNavHistory([])
    setScreen(next)
  }, [])

  return { screen, setScreen, setNavHistory, screenRef, navHistoryRef, go, resetTo }
}

export type Navigation = ReturnType<typeof useNavigation>
