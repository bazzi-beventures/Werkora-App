// Browser-Verlauf und Hardware-Zurück der Mitarbeiter-App, aus App.tsx gezogen
// (Charge U Punkt 3). App.tsx ruft diesen Hook NACH usePushMeldungen auf — warum,
// steht in useNavigation.ts.
import { useEffect, useRef } from 'react'
import { consumeBack, consumeScreenBack } from '../shared/backButton'
import { trackNav } from '../shared/breadcrumbs'
import { retreat } from '../shared/navHistory'
import type { Navigation } from './useNavigation'

// Vom Inline-Boot-Skript in index.html gesetzt (siehe vite.config.ts,
// BOOT_BACK_GUARD). Optional, weil es im Vitest-DOM und in Dev-Sonderfällen
// fehlen kann — der Aufruf unten ist deshalb überall abgesichert.
declare global {
  interface Window {
    werkoraBackGuard?: (aktiv: boolean) => void
  }
}

export function useZurueckKnopf(
  { screen, setScreen, setNavHistory, navHistoryRef }: Navigation,
  leaveRapport: (next: () => void) => void,
): void {
  // Diagnose-Breadcrumb je Screenwechsel (Spec docs/specs/support-ticket.md §5.3).
  // Im Effekt, nicht im Render: `trackNav` schreibt in einen Modul-Puffer, und
  // ein Seiteneffekt während des Renders wäre ein Purity-Verstoss.
  //
  // Wie jeder Hook der App-Hülle wird er in App.tsx VOR den frühen Returns
  // (`screen === 'loading'`, Modul-Wächter) aufgerufen. Ein Hook dahinter wird
  // im ersten Render (screen = 'loading') gar nicht erreicht und ab dem Wechsel
  // auf 'login'/'home' plötzlich schon — React zählt dann mehr Hooks als zuvor,
  // wirft Fehler #310 und unmountet den GANZEN Baum: weisse Seite statt App.
  useEffect(() => { trackNav(screen) }, [screen])

  // Push a history entry on every screen change so the back button has something to pop
  useEffect(() => {
    history.pushState(null, '', window.location.href)
  }, [screen])

  // Der popstate-Handler wird einmal registriert und sähe sonst dauerhaft die
  // Fassung des ersten Renders (mit user === null).
  const leaveRapportRef = useRef(leaveRapport)
  useEffect(() => { leaveRapportRef.current = leaveRapport }, [leaveRapport])

  // Hardware-/Browser-Zurück → eine Ebene zurück, nicht pauschal auf die Hauptmaske.
  //
  // Die Reihenfolge ist die Sichtbarkeits-Reihenfolge von oben nach unten:
  // 1. Offene Overlays (Material-Popup, Bild-Lightbox, Filter-Sheet) — sie liegen
  //    optisch über allem, also schliessen sie zuerst.
  // 2. Bereiche mit eigenem Verlauf (der Admin-Bereich navigiert über
  //    `useAdminNav`). `false` heisst «dort ist die Wurzel erreicht».
  // 3. Der eigene Verlauf der Mitarbeiter-App.
  // 4. Nichts mehr übrig: Der Druck wird verschluckt, die App bleibt offen.
  //    Bewusst so — Zurück auf der Hauptmaske schliesst die PWA nicht.
  //
  // Bis hierher hat der Wächter aus dem Inline-Boot-Skript ausgeholfen: der
  // läuft schon während des «Laden…»-Screens, wo dieser Effekt es naturgemäss
  // noch nicht tut. Jetzt tritt er ab, sonst pusht jeder Zurück-Druck zwei
  // Einträge.
  useEffect(() => {
    window.werkoraBackGuard?.(false)
    const onPopState = () => {
      history.pushState(null, '', window.location.href) // re-add entry so next back press still works
      if (consumeBack()) return
      if (consumeScreenBack()) return

      const step = retreat(navHistoryRef.current)
      const previous = step.previous
      if (previous === undefined) return

      // Im Rapport-Chat erst die Rückfrage — der Hardware-Zurück ist dort der
      // Ausgang, der am leichtesten aus Versehen getroffen wird. Erst wenn sie
      // bestätigt ist, wird der Verlauf tatsächlich abgetragen; sonst stünde man
      // nach «Abbrechen» mit einem verkürzten Verlauf da.
      leaveRapportRef.current(() => {
        setNavHistory(step.history)
        setScreen(previous)
      })
    }
    window.addEventListener('popstate', onPopState)
    return () => {
      window.removeEventListener('popstate', onPopState)
      window.werkoraBackGuard?.(true)
    }
  }, [navHistoryRef, setNavHistory, setScreen])
}
