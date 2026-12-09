// Speicher der «Zuletzt geöffnet»-Liste (admin/operative/zuletztGeoeffnet.ts):
// die letzten Projekte, die dieses Konto im Admin geöffnet hat (localStorage,
// pro Konto). Liegt in shared/, weil auch die Support-Meldung die obersten
// fünf mitschickt (api/support.ts) — und die Hilfe-Blase gehört zu beiden Apps,
// darf also nichts aus dem Admin-Chunk laden.

const KEY_PREFIX = 'zuletzt-projekte:'
/** So viele Projekte merkt sich die Liste — die ältesten fallen heraus. */
export const ZULETZT_MAX = 30

export interface ZuletztEintrag {
  id: string
  name: string
  nummer: string | null
  kunde: string | null
  /** Zeitpunkt des letzten Öffnens, ISO-UTC. */
  at: string
}

function storageKey(userId: string): string {
  return `${KEY_PREFIX}${userId}`
}

function istEintrag(x: unknown): x is ZuletztEintrag {
  if (!x || typeof x !== 'object') return false
  const e = x as Record<string, unknown>
  return typeof e.id === 'string' && typeof e.name === 'string' && typeof e.at === 'string'
}

export function leseZuletzt(userId: string | null): ZuletztEintrag[] {
  if (!userId) return []
  try {
    const raw = localStorage.getItem(storageKey(userId))
    if (!raw) return []
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed.filter(istEintrag).slice(0, ZULETZT_MAX)
  } catch {
    // Kaputter Wert oder gesperrter Speicher (privates Fenster): leer.
    return []
  }
}

export function schreibeZuletzt(userId: string, liste: readonly ZuletztEintrag[]): void {
  try {
    localStorage.setItem(storageKey(userId), JSON.stringify(liste))
  } catch {
    // Ohne Speicher gilt die Liste nur bis zum Neuladen — kein Fehler wert.
  }
}

/** Für die Support-Meldung: die obersten `n`, OHNE Kunde — der Name des
 *  Projekts reicht dem Support zum Nachsehen, der Kunde bleibt auf dem Gerät. */
export function zuletztFuerSupport(userId: string | null, n = 5) {
  return leseZuletzt(userId).slice(0, n).map(({ id, name, nummer, at }) => ({ id, name, nummer, at }))
}
