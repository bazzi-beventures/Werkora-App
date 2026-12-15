/**
 * Ladefehler einer Programmdatei nach einem Release — und das einmalige
 * Neuladen, das ihn behebt (Fall «weisse Seite nach dem Aufwachen», 2026-12).
 *
 * Wie es dazu kommt: Die Admin-Screens sind eigene Dateien (`lazy()`), deren
 * Namen mit jedem Release wechseln. Kommt ein Tab nach ≥ 30 min zurück, lädt
 * er das wartende Update (api/registerSW.ts). Der neue Service Worker übernimmt
 * dabei ALLE Tabs (`clientsClaim`) und räumt den alten Precache weg
 * (`cleanupOutdatedCaches`). Ein zweiter Tab mit dem alten Stand fragt beim
 * nächsten Screenwechsel nach einer Datei, die es nicht mehr gibt → 404 →
 * `import()` scheitert. Ohne Abfangen war das eine weisse Seite.
 *
 * Abhilfe: einmal neu laden — dann läuft der Tab auf dem neuen Stand. Die
 * Sperre in sessionStorage verhindert eine Schleife, falls die Datei auch
 * danach fehlt (dann zeigt die Fehlergrenze ihren Knopf).
 */
import { canReloadNow } from '../api/reloadGuard'

const SPERRE_KEY = 'werkora:chunk-neuladen-at'
/** Innerhalb dieser Zeit nach einem Auto-Neuladen kein zweites. */
export const NEULADEN_SPERRE_MS = 60 * 1000

/** Ist das ein Ladefehler einer Programmdatei (und kein Fehler im Code)? */
export function istChunkLadefehler(fehler: unknown): boolean {
  if (!fehler || typeof fehler !== 'object') return false
  const { name, message } = fehler as { name?: unknown; message?: unknown }
  if (name === 'ChunkLoadError') return true
  const text = typeof message === 'string' ? message : ''
  return /Failed to fetch dynamically imported module|error loading dynamically imported module|Importing a module script failed|Unable to preload CSS|Loading (CSS )?chunk .* failed/i.test(text)
}

/** Darf jetzt automatisch neu geladen werden? Rein, ohne Uhr und Speicher. */
export function autoNeuladenErlaubt(jetzt: number, letztesNeuladen: number | null, online: boolean,
                                    frei: boolean): boolean {
  if (!online || !frei) return false
  return letztesNeuladen === null || jetzt - letztesNeuladen >= NEULADEN_SPERRE_MS
}

function letztesNeuladen(): number | null {
  try {
    const wert = Number(sessionStorage.getItem(SPERRE_KEY))
    return Number.isFinite(wert) && wert > 0 ? wert : null
  } catch {
    return null
  }
}

/**
 * Lädt die Seite einmal neu, wenn es erlaubt ist. `true` = Neuladen läuft,
 * der Aufrufer zeigt nichts weiter; `false` = es bleibt beim Fehlerbild.
 */
export function chunkFehlerNeuladen(): boolean {
  const jetzt = Date.now()
  if (!autoNeuladenErlaubt(jetzt, letztesNeuladen(), navigator.onLine, canReloadNow())) return false
  try {
    sessionStorage.setItem(SPERRE_KEY, String(jetzt))
  } catch {
    // Ohne Speicher keine Sperre — dann lieber kein Auto-Neuladen als eine Schleife.
    return false
  }
  window.location.reload()
  return true
}

/**
 * Vite meldet scheiternde Vorab-Ladungen (Abhängigkeiten eines `lazy()`-Screens)
 * als `vite:preloadError`. Hier wird dann gleich neu geladen, statt dass der
 * Fehler bis zur Fehlergrenze durchschlägt.
 */
export function installiereChunkFehlerNeuladen(): void {
  window.addEventListener('vite:preloadError', (event) => {
    if (chunkFehlerNeuladen()) event.preventDefault()
  })
}
