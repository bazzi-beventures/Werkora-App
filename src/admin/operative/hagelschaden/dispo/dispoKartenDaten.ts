import type { DispoPlan, DispoTour } from '../../../../api/admin/hagelschadenDispo'

// GeoJSON der Dispositionskarte (DispoKarte.tsx) — rein, ohne Karte.

type Feature = {
  type: 'Feature'
  properties: Record<string, string | number>
  geometry: { type: 'LineString'; coordinates: [number, number][] } | { type: 'Point'; coordinates: [number, number] }
}

export function kartenDaten(plan: DispoPlan, tag: string, farbe: (t: DispoTour) => string): { linien: Feature[]; punkte: Feature[] } {
  const linien: Feature[] = []
  const punkte: Feature[] = []
  const depot: [number, number] | null = plan.depot ? [plan.depot.lon, plan.depot.lat] : null
  for (const t of plan.tage) {
    if (tag !== 'alle' && t.datum !== tag) continue
    for (const tour of t.touren) {
      const f = farbe(tour)
      const coords: [number, number][] = tour.stopps.map(s => [s.lon, s.lat])
      linien.push({
        type: 'Feature', properties: { farbe: f },
        geometry: { type: 'LineString', coordinates: depot ? [depot, ...coords, depot] : coords },
      })
      tour.stopps.forEach((s, i) => punkte.push({
        type: 'Feature',
        properties: { farbe: f, nr: String(i + 1), titel: `${s.start} ${s.projekt_nr} ${s.projekt_name}` },
        geometry: { type: 'Point', coordinates: [s.lon, s.lat] },
      }))
    }
  }
  return { linien, punkte }
}
