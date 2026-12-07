// Rückfrage «Projekt ist abgeschlossen — reaktivieren?» (Server: 409
// `projekt_abgeschlossen`, agents/routers/_projekt_sperre.py).
//
// `apiFetch` kennt nur diese Registry, nicht den Dialog: der wohnt im Admin-Chunk
// (admin/components/ProjektAbgeschlossenDialog.tsx) und meldet sich hier an. Ohne
// Anmeldung (Mitarbeiter-App) bleibt es beim Fehler mit dem Klartext des Servers.

export const PROJEKT_ABGESCHLOSSEN = 'projekt_abgeschlossen'
// Query-Parameter für «Trotzdem verrechnen» — nur die Rechnung lässt ihn gelten.
export const TROTZ_ABSCHLUSS_PARAM = 'trotz_abschluss'

export interface ProjektSperre {
  message: string
  project_id: string
  project_name: string
  project_status: string
  aktion: string
  trotzdem_erlaubt: boolean
}

// 'nochmal' = Projekt ist wieder offen, Aufruf wiederholen; 'trotzdem' = mit
// Parameter wiederholen; null = abgebrochen.
export type SperrAntwort = 'nochmal' | 'trotzdem' | null
type Rueckfrage = (sperre: ProjektSperre) => Promise<SperrAntwort>

let rueckfrage: Rueckfrage | null = null

/** Meldet den Dialog an; gibt die Abmeldung zurück (für useEffect). */
export function registriereProjektSperre(fn: Rueckfrage): () => void {
  rueckfrage = fn
  return () => { if (rueckfrage === fn) rueckfrage = null }
}

/** Liest die Sperre aus dem rohen `detail`, sonst null. */
export function alsProjektSperre(detail: unknown): ProjektSperre | null {
  if (!detail || typeof detail !== 'object') return null
  const d = detail as Record<string, unknown>
  if (d.code !== PROJEKT_ABGESCHLOSSEN || typeof d.project_id !== 'string' || !d.project_id) return null
  return {
    message: String(d.message ?? ''),
    project_id: d.project_id,
    project_name: String(d.project_name ?? ''),
    project_status: String(d.project_status ?? 'abgeschlossen'),
    aktion: String(d.aktion ?? ''),
    trotzdem_erlaubt: d.trotzdem_erlaubt === true,
  }
}

/** Fragt nach, falls ein Dialog angemeldet ist; sonst null (= Fehler bleibt). */
export async function frageProjektSperre(sperre: ProjektSperre): Promise<SperrAntwort> {
  return rueckfrage ? rueckfrage(sperre) : null
}

export function mitTrotzdem(path: string): string {
  return `${path}${path.includes('?') ? '&' : '?'}${TROTZ_ABSCHLUSS_PARAM}=1`
}
