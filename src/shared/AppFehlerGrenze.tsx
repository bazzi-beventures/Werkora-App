/**
 * Fehlergrenze der Werkora-App: statt einer weissen Seite ein Hinweis mit
 * «Neu laden» (Fall «weisse Seite nach dem Aufwachen», 2026-12).
 *
 * Wirft ein Teil beim Aufbau, reisst React ohne Grenze den ganzen Baum ab —
 * keine Navigation, kein Hinweis, nur Weiss. Zwei Stellen nutzen die Grenze:
 *
 * - `bereich="app"` um die ganze App (main.tsx, adminSite/main.tsx): das
 *   letzte Netz.
 * - `bereich="screen"` um den Screen im Admin (AdminApp.tsx): die Seitenleiste
 *   bleibt stehen, ein anderer Menüpunkt bringt weiter. Zurückgesetzt wird sie
 *   über den `key` des umgebenden Fragments (Screenwechsel).
 *
 * Fehlt nur eine Datei einer alten Version (shared/chunkFehler.ts), lädt sie
 * einmal von selbst neu. Jeder Absturz geht ins `error_log`.
 */
import { Component, type ErrorInfo, type ReactNode } from 'react'
import { meldeClientFehler, type ClientFehlerApp } from '../api/clientFehler'
import { chunkFehlerNeuladen, istChunkLadefehler } from './chunkFehler'
import './AppFehlerGrenze.css'

interface Props {
  bereich: 'app' | 'screen'
  app: ClientFehlerApp
  /** Name des Screens fürs Protokoll. */
  screen?: string
  children: ReactNode
}

interface State {
  fehler: Error | null
  neuladen: boolean
}

export default class AppFehlerGrenze extends Component<Props, State> {
  state: State = { fehler: null, neuladen: false }

  static getDerivedStateFromError(fehler: Error): Partial<State> {
    return { fehler }
  }

  componentDidCatch(fehler: Error, info: ErrorInfo): void {
    const chunk = istChunkLadefehler(fehler)
    console.error('[Werkora] Absturz abgefangen:', fehler, info.componentStack)
    meldeClientFehler(fehler, chunk ? 'chunk' : 'render', this.props.app, this.props.screen)
    if (chunk && chunkFehlerNeuladen()) this.setState({ neuladen: true })
  }

  render(): ReactNode {
    const { fehler, neuladen } = this.state
    if (!fehler) return this.props.children

    const chunk = istChunkLadefehler(fehler)
    const klasse = this.props.bereich === 'app' ? 'app-fehler app-fehler--voll' : 'app-fehler'
    return (
      <div className={klasse} role="alert">
        <div className="app-fehler-titel">
          {neuladen ? 'Werkora lädt neu…'
            : chunk ? 'Es gibt eine neue Version von Werkora'
            : 'Das konnte nicht angezeigt werden'}
        </div>
        {!neuladen && (
          <>
            <p className="app-fehler-text">
              {chunk
                ? 'Bitte einmal neu laden, dann geht es mit dem neuen Stand weiter.'
                : 'Beim Aufbau ist ein Fehler passiert. Er ist bei uns gemeldet. Neu laden hilft meistens.'}
            </p>
            <button type="button" className="app-fehler-knopf" onClick={() => window.location.reload()}>
              Neu laden
            </button>
          </>
        )}
      </div>
    )
  }
}
