// «Fehlt etwas?» (docs/specs/fehlt-meldung.md): der Monteur meldet, was für den Rapport
// fehlt, Manager light und Manager lesen es und haken es ab.
import { apiFetch, apiFormFetch } from './client'
import type { Antwort } from './generated'

export type FehltMeldung = Antwort<'FehltMeldung'>

/** Deckel wie am Server (`agents/routers/fehlt_meldungen.py::MAX_ZEICHEN`). */
export const MAX_FEHLT_ZEICHEN = 500

const BASIS = '/pwa/fehlt-meldungen'
const ADMIN = '/pwa/admin/fehlt-meldungen'

const post = (body: unknown) => ({
  method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
})

export function meldeFehlendes(text: string, projectId: string | null): Promise<FehltMeldung> {
  return apiFetch<FehltMeldung>(BASIS, post({ text, project_id: projectId }))
}

export async function getMeineFehltMeldungen(): Promise<FehltMeldung[]> {
  return (await apiFetch<Antwort<'FehltMeldungen'>>(`${BASIS}/meine`)).meldungen
}

export function zieheFehltMeldungZurueck(id: string): Promise<FehltMeldung> {
  return apiFetch<FehltMeldung>(`${BASIS}/${encodeURIComponent(id)}/zurueckziehen`, post({}))
}

export async function transkribiereFehlt(blob: Blob): Promise<string> {
  const form = new FormData()
  form.append('audio', blob, 'aufnahme.webm')
  return (await apiFormFetch<Antwort<'Transkript'>>(`${BASIS}/transcribe`, form)).text.trim()
}

export async function getOffeneFehltMeldungen(): Promise<FehltMeldung[]> {
  return (await apiFetch<Antwort<'FehltMeldungen'>>(ADMIN)).meldungen
}

export function erledigeFehltMeldung(id: string, antwort: string): Promise<FehltMeldung> {
  return apiFetch<FehltMeldung>(`${ADMIN}/${encodeURIComponent(id)}/erledigen`, post({ antwort: antwort || null }))
}
