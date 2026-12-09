// Meldungen «defekt»/«verloren» aus der Monteur-App im Büro (Indirect Materials,
// docs/specs/indirect-materials.md §5.7, §8). Eine Meldung ändert keinen Bestand; das Büro
// entscheidet im Reiter und setzt sie dann auf «erledigt».
import { apiFetch, apiUrl } from '../client'
import type { Antwort } from '../generated'

export type ImMeldung = Antwort<'ImMeldung'>

const BASIS = '/pwa/admin/indirect-materials/meldungen'

export async function getMeldungen(status?: ImMeldung['status']): Promise<ImMeldung[]> {
  return (await apiFetch<Antwort<'ImMeldungen'>>(status ? `${BASIS}?status=${status}` : BASIS)).meldungen
}

export function erledigeMeldung(issueId: string, notiz: string | null): Promise<ImMeldung> {
  return apiFetch<ImMeldung>(`${BASIS}/${encodeURIComponent(issueId)}/erledigen`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ notiz }),
  })
}

export function meldungFotoUrl(issueId: string): string {
  return apiUrl(`${BASIS}/${encodeURIComponent(issueId)}/foto`)
}
