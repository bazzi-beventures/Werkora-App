// Firmensitz auf der Auftragskarte: Koordinate laden und als Raute markieren.
// Aus ProjectScheduleMap herausgezogen (Grössen-Budget); nur von dort importiert —
// hier hängt maplibre-gl dran, das gehört nicht in den Kalender-Chunk.
//
// Spec: docs/specs/einsatzplanung-auftragskarte.md §7.3
import { useEffect, useMemo, useState, type RefObject } from 'react'
import { useQuery } from '@tanstack/react-query'
import type { Map as MapLibreMap } from 'maplibre-gl'
import { maplibregl } from './maplibre'
import { firmensitzAbfrage } from './kartenVorladen'
import { queryClient } from '../../shared/queryClient'
import './firmensitzMarker.css'

// Länger wartet der erste Ausschnitt nicht auf den Firmensitz (meist ist er
// vorgeladen, kartenVorladen.ts). Kommt er später, schwenkt die Karte hin.
const SITZ_WARTEN_MS = 800

export interface Sitz { lat: number; lon: number }

/** `sitz` = Koordinate oder `null`; `sitzGeklaert` = die Antwort ist da (oder die
 *  Wartezeit vorbei) — erst dann setzt die Karte ihren ersten Ausschnitt. */
export function useFirmensitz(): { sitz: Sitz | null; sitzGeklaert: boolean } {
  const { data, isPending } = useQuery(firmensitzAbfrage, queryClient)
  const [wartenVorbei, setWartenVorbei] = useState(false)
  useEffect(() => {
    const id = window.setTimeout(() => setWartenVorbei(true), SITZ_WARTEN_MS)
    return () => window.clearTimeout(id)
  }, [])
  const lat = data?.lat
  const lon = data?.lon
  const sitz = useMemo(
    () => (typeof lat === 'number' && typeof lon === 'number' ? { lat, lon } : null),
    [lat, lon],
  )
  return { sitz, sitzGeklaert: !isPending || wartenVorbei }
}

/** HTML-Marker wie die Cluster: folgt dem Theme per CSS, kein Canvas-Layer. Ohne ihn
 *  wäre unklar, warum die Karte gerade dort steht. */
export function useSitzMarker(
  mapRef: RefObject<MapLibreMap | null>, ready: boolean, sitz: Sitz | null,
): void {
  useEffect(() => {
    const map = mapRef.current
    if (!map || !ready || !sitz) return
    const el = document.createElement('div')
    el.className = 'project-map-sitz'
    el.title = 'Firmensitz'
    el.setAttribute('role', 'img')
    el.setAttribute('aria-label', 'Firmensitz')
    const marker = new maplibregl.Marker({ element: el }).setLngLat([sitz.lon, sitz.lat]).addTo(map)
    return () => { marker.remove() }
  }, [mapRef, ready, sitz])
}
