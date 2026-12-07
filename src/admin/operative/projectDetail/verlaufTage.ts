import type { ProjectHistoryEvent } from '../../../api/admin/projects'

// Tagesgruppen des Projektverlaufs (VerlaufPanel.tsx) — rein.

/** «Heute» / «Gestern» / «17.09.2026» — in der Zeitzone des Betrachters. */
export function tagesTitel(iso: string, heute: Date = new Date()): string {
  const d = new Date(iso)
  const gleicherTag = (a: Date, b: Date) => a.toDateString() === b.toDateString()
  if (gleicherTag(d, heute)) return 'Heute'
  const gestern = new Date(heute)
  gestern.setDate(gestern.getDate() - 1)
  if (gleicherTag(d, gestern)) return 'Gestern'
  return d.toLocaleDateString('de-CH', { day: '2-digit', month: '2-digit', year: 'numeric' })
}

/** Ereignisse in Tagesblöcke — Reihenfolge bleibt, wie der Server sie liefert. */
export function nachTagen(events: ProjectHistoryEvent[], heute?: Date) {
  const bloecke: { titel: string; events: ProjectHistoryEvent[] }[] = []
  for (const ereignis of events) {
    const titel = tagesTitel(ereignis.at, heute)
    const letzter = bloecke[bloecke.length - 1]
    if (letzter && letzter.titel === titel) letzter.events.push(ereignis)
    else bloecke.push({ titel, events: [ereignis] })
  }
  return bloecke
}
