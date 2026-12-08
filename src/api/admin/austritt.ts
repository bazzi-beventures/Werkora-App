// Mitarbeiter-Austritt: ausblenden statt anonymisieren (docs/specs/mitarbeiter-austritt.md).
// Austritt sperrt Person und Konto, Name und Daten bleiben; «Wieder aktivieren» holt beides zurück.
import { apiFetch } from '../client'
import type { Antwort } from '../generated'

export type AusgetretenePerson = Antwort<'AusgetretenePerson'>

export async function listAusgetretene(): Promise<AusgetretenePerson[]> {
  const res = await apiFetch<Antwort<'Ausgetretene'>>('/pwa/admin/staff/ausgetretene')
  return Array.isArray(res?.personen) ? res.personen : []
}

/** `austrittAm` = letzter Arbeitstag (YYYY-MM-DD), nie in der Zukunft. */
export async function erfasseAustritt(staffId: string, austrittAm: string): Promise<Antwort<'Erledigt'>> {
  return apiFetch<Antwort<'Erledigt'>>(`/pwa/admin/staff/${encodeURIComponent(staffId)}/austritt`, {
    method: 'POST',
    body: JSON.stringify({ austritt_am: austrittAm }),
  })
}

export async function wiederAktivieren(staffId: string): Promise<Antwort<'Erledigt'>> {
  return apiFetch<Antwort<'Erledigt'>>(`/pwa/admin/staff/${encodeURIComponent(staffId)}/wiedereintritt`, {
    method: 'POST',
  })
}
