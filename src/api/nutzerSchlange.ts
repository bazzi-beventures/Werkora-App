/**
 * Warteschlangen im localStorage, je Konto eine — docs/specs/sicherheits-audit-2026-11.md §2.4.
 *
 * Bis v26 hingen Stempel, Aufgaben-Haken und Projekt-Entwürfe am GERÄT: am
 * Werkhof-Tablet buchte die nächste Anmeldung die wartenden Stempel des Vorgängers
 * unter eigenem Namen. Jetzt trägt der Schlüssel das Konto (`<name>:<userId>`), wie
 * bei den IndexedDB-Schlangen (Rapport, Fotos, Lieferschein).
 *
 * Kein Löschen beim Abmelden: das hier ist unversandte Arbeit. Sie wartet, bis
 * dasselbe Konto wieder da ist.
 */
export const SCHLANGE = {
  STEMPEL: 'zeit_offline_queue',
  ENTWUERFE: 'projektEntwurf_offline_queue',
  AUFGABEN: 'hinweise_offline_queue',
} as const

type SchlangenName = typeof SCHLANGE[keyof typeof SCHLANGE]

export function schlangenKey(name: SchlangenName, userId: string): string {
  return `${name}:${userId}`
}

/** Liest eine Liste; fehlend oder kaputt ergibt `[]` (selbstheilend). */
export function leseListe<T>(key: string): T[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(key) || '[]')
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

export function ladeSchlange<T>(name: SchlangenName, userId: string): T[] {
  return leseListe<T>(schlangenKey(name, userId))
}

export function speichereSchlange<T>(name: SchlangenName, userId: string, q: T[]): void {
  const key = schlangenKey(name, userId)
  // Leer heisst weg: sonst sammelt ein Tablet je Konto, das es je gesehen hat, Schlüssel.
  if (q.length === 0) localStorage.removeItem(key)
  else localStorage.setItem(key, JSON.stringify(q))
}
