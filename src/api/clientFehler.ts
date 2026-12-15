/**
 * Meldet einen Absturz der Oberfläche ans `error_log` (`POST /pwa/client-fehler`,
 * agents/routers/client_fehler.py). Ohne Sitzung antwortet der Server 401 —
 * das ist in Ordnung, gemeldet wird nur best effort.
 */
import { apiFetch } from './client'
import type { Antwort } from './generated'

export type ClientFehlerApp = 'pwa' | 'admin' | 'betreiber'

const gemeldet = new Set<string>()

export function meldeClientFehler(fehler: unknown, art: 'render' | 'chunk', app: ClientFehlerApp,
                                  screen = ''): void {
  const meldung = (fehler instanceof Error ? fehler.message : String(fehler)).slice(0, 2000)
  // Je Seitenleben jede Meldung nur einmal — eine Schleife flutet sonst das Protokoll.
  const schluessel = `${art}|${meldung}`
  if (gemeldet.has(schluessel)) return
  gemeldet.add(schluessel)
  const stack = fehler instanceof Error ? (fehler.stack ?? '').slice(0, 8000) : ''
  apiFetch<Antwort<'ClientFehlerQuittung'>>('/pwa/client-fehler', {
    method: 'POST',
    body: JSON.stringify({ art, meldung, stack, screen: screen.slice(0, 120), app }),
  }).catch(() => { /* best effort — die Seite zeigt ihren Hinweis so oder so */ })
}
