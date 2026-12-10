// Meldungen zu Betriebsmaterial im Büro (docs/specs/indirect-materials.md §5.7, §14.5):
// aus der Monteur-App («defekt», «verloren», am Gegenstand oder am Fahrzeug) und aus der
// Bestätigung einer Übergabe («Mangel», «nicht erhalten», «Einwand»). Ablauf: übernehmen
// (offen → in Arbeit), erledigen (mit Ergebnis). Eine Meldung bucht nichts.
import { apiFetch, apiUrl } from '../client'
import type { Antwort } from '../generated'

export type ImMeldung = Antwort<'ImMeldung'>
export type ImMeldungSchritt = Antwort<'ImMeldungSchritt'>
export type ImMeldungErgebnis = NonNullable<ImMeldung['ergebnis']>

const BASIS = '/pwa/admin/indirect-materials/meldungen'
const json = (body: unknown) => ({
  method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
})

/** `'offen'` heisst Pendenz: offen und in Arbeit. */
export async function getMeldungen(status?: 'offen'): Promise<ImMeldung[]> {
  return (await apiFetch<Antwort<'ImMeldungen'>>(status ? `${BASIS}?status=${status}` : BASIS)).meldungen
}

export function uebernehmeMeldung(issueId: string, notiz: string | null): Promise<ImMeldungSchritt> {
  return apiFetch<ImMeldungSchritt>(`${BASIS}/${encodeURIComponent(issueId)}/uebernehmen`, json({ notiz }))
}

export function erledigeMeldung(issueId: string, ergebnis: ImMeldungErgebnis, notiz: string | null): Promise<ImMeldungSchritt> {
  return apiFetch<ImMeldungSchritt>(`${BASIS}/${encodeURIComponent(issueId)}/erledigen`, json({ ergebnis, notiz }))
}

export function meldungFotoUrl(issueId: string): string {
  return apiUrl(`${BASIS}/${encodeURIComponent(issueId)}/foto`)
}
