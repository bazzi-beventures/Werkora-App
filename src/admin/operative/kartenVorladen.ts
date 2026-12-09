// Auftragskarte vorladen — damit der Klick auf «Karte» nicht erst alles holt.
//
// Ohne Vorladen lief beim Öffnen alles nacheinander: Kartenbibliothek (250 KB gzip),
// Worker (150 KB), Firmensitz, dann erst die Verbindung zu swisstopo (Stil, Kacheln,
// Schriften). Hier wird das vorgezogen, sobald die Einsatzplanung offen und der Browser
// untätig ist (bzw. sofort, wenn der Zeiger auf den Reiter «Karte» kommt):
// Code + Worker, Firmensitz, und der Verbindungsaufbau zu swisstopo.
//
// Die Bibliothek bleibt ein eigener Chunk (siehe ProjectScheduleCalendar): auf dem
// Handy wird nur bei Absicht vorgeladen, nicht im Leerlauf.
//
// Spec: docs/specs/einsatzplanung-auftragskarte.md §7.1
import { lazy, useEffect } from 'react'
import { getFirmensitz } from '../../api/admin/tenant'
import { queryClient } from '../../shared/queryClient'

/** Der Firmensitz ändert sich fast nie; einmal je Sitzung reicht. Ein Fehler (Netz,
 *  Spalte noch nicht da) heisst nur: Startausschnitt ohne Sitz. */
export const firmensitzAbfrage = {
  queryKey: ['einsatzplanung', 'firmensitz'] as const,
  queryFn: getFirmensitz,
  staleTime: Infinity,
}

const ladeKarte = () => import('./ProjectScheduleMap')

export const ProjectScheduleMapLazy = lazy(ladeKarte)

// Stil, Kacheln, Sprites und Schriften kommen von diesem Host (SWISSTOPO_STYLE).
const SWISSTOPO_HOST = 'https://vectortiles.geo.admin.ch'

let vorgeladen = false

export function karteVorladen(): void {
  if (vorgeladen) return
  vorgeladen = true
  const link = document.createElement('link')
  link.rel = 'preconnect'
  link.href = SWISSTOPO_HOST
  // MapLibre lädt im CORS-Modus — nur eine passende Verbindung wird genutzt.
  link.crossOrigin = 'anonymous'
  document.head.appendChild(link)
  void queryClient.prefetchQuery(firmensitzAbfrage)
  ladeKarte()
    .then(() => import('./maplibre'))
    .then(m => m.vorwaermen())
    .catch(() => { vorgeladen = false })
}

/** Im Leerlauf vorladen, solange `aktiv` (Kartenansicht erlaubt, kein Handy). */
export function useKarteVorladen(aktiv: boolean): void {
  useEffect(() => {
    if (!aktiv) return
    if (typeof window.requestIdleCallback === 'function') {
      const id = window.requestIdleCallback(karteVorladen, { timeout: 4000 })
      return () => window.cancelIdleCallback(id)
    }
    const id = window.setTimeout(karteVorladen, 1500)
    return () => window.clearTimeout(id)
  }, [aktiv])
}
