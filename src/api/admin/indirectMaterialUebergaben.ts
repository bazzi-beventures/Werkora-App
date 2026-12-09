// Übergabe und Rücknahme (Indirect Materials, docs/specs/indirect-materials.md §7).
// Ein Vorgang entsteht offen mit eingefrorener Liste und bucht erst beim Abschluss:
// Unterschrift vor Ort, Scan des Papiers oder «ohne Bestätigung» mit Grund.
import { apiFetch, apiFormFetch, apiUrl } from '../client'
import type { Antwort } from '../generated'

export type ImUebergabe = Antwort<'ImUebergabe'>
export type ImPosition = Antwort<'ImPosition'>
export type ImPersonZuteilung = Antwort<'ImPersonZuteilung'>
export type ImUebergabeArt = ImUebergabe['art']
export type ImUebergabeStatus = ImUebergabe['status']
export type ImQuelle = ImPosition['quelle']
export type ImErgebnis = NonNullable<ImPosition['ergebnis']>

/** Eine Zeile beim Anlegen; Bezeichnung und Nummern friert der Server ein. */
export type ImPositionAnfrage = Pick<ImPosition, 'indirect_material_id' | 'menge' | 'quelle' | 'ergebnis'>

export type ImVorgangNeu = Pick<ImUebergabe, 'art' | 'staff_id' | 'vehicle_id' | 'km_stand' | 'bemerkung'>
  & Record<'positionen', ImPositionAnfrage[]>

const BASIS = '/pwa/admin/indirect-materials/uebergaben'
const id = (v: string) => encodeURIComponent(v)
const json = (method: string, body: unknown) => ({
  method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
})

export async function getUebergaben(filter: { staffId?: string; vehicleId?: string } = {}): Promise<ImUebergabe[]> {
  const q = new URLSearchParams()
  if (filter.staffId) q.set('staff_id', filter.staffId)
  if (filter.vehicleId) q.set('vehicle_id', filter.vehicleId)
  const qs = q.toString()
  return (await apiFetch<Antwort<'ImUebergaben'>>(qs ? `${BASIS}?${qs}` : BASIS)).uebergaben
}

export async function getUebergabeVorschlag(
  art: ImUebergabeArt, staffId: string, vehicleId: string | null,
): Promise<ImPosition[]> {
  const q = new URLSearchParams({ art, staff_id: staffId })
  if (vehicleId) q.set('vehicle_id', vehicleId)
  return (await apiFetch<Antwort<'ImUebergabeVorschlag'>>(`${BASIS}/vorschlag?${q}`)).positionen
}

export function legeUebergabeAn(vorgang: ImVorgangNeu): Promise<ImUebergabe> {
  return apiFetch<ImUebergabe>(BASIS, json('POST', vorgang))
}

export function getUebergabe(handoverId: string): Promise<ImUebergabe> {
  return apiFetch<ImUebergabe>(`${BASIS}/${id(handoverId)}`)
}

/** Unterschrift am Gerät des Büros (PNG als Data-URI). */
export function bestaetigeVorOrt(handoverId: string, unterschrift: string, name: string | null): Promise<ImUebergabe> {
  return apiFetch<ImUebergabe>(`${BASIS}/${id(handoverId)}/bestaetigen`,
    json('POST', { weg: 'vor_ort', unterschrift, name }))
}

export function schliesseOhneBestaetigungAb(handoverId: string, grund: string): Promise<ImUebergabe> {
  return apiFetch<ImUebergabe>(`${BASIS}/${id(handoverId)}/bestaetigen`, json('POST', { weg: 'ohne', grund }))
}

/** Das unterschriebene Blatt (PDF, JPEG, PNG) — schliesst den Vorgang ab. */
export function ladePapierHoch(handoverId: string, file: File): Promise<ImUebergabe> {
  const fd = new FormData()
  fd.append('file', file)
  return apiFormFetch<ImUebergabe>(`${BASIS}/${id(handoverId)}/papier`, fd)
}

export function storniereUebergabe(handoverId: string): Promise<ImUebergabe> {
  return apiFetch<ImUebergabe>(`${BASIS}/${id(handoverId)}/stornieren`, { method: 'POST' })
}

/** Das Protokoll; bei einem offenen Vorgang der Entwurf zum Drucken. */
export function uebergabeProtokollUrl(handoverId: string): string {
  return apiUrl(`${BASIS}/${id(handoverId)}/protokoll`)
}

export function uebergabeScanUrl(handoverId: string): string {
  return apiUrl(`${BASIS}/${id(handoverId)}/scan`)
}

/** Was beim Mitarbeiter als Link steht und was der Austritt-Dialog zeigt (§6.4). */
export function getImPerson(staffId: string): Promise<ImPersonZuteilung> {
  return apiFetch<ImPersonZuteilung>(`/pwa/admin/indirect-materials/person/${id(staffId)}`)
}
