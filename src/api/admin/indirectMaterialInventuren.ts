// Fahrzeuginventur im Büro (Indirect Materials, docs/specs/indirect-materials.md §5.6, §9):
// starten, selbst ausfüllen, je Abweichung entscheiden und abschliessen. Erst der Abschluss
// bucht.
import { apiFetch } from '../client'
import type { Antwort } from '../generated'
import type { InventurErfassung } from '../indirectMaterialsMein'

export type ImInventur = Antwort<'ImInventur'>
export type ImInventurPosition = Antwort<'ImInventurPosition'>
export type ImInventurDetail = Antwort<'ImInventurDetail'>
export type InventurEntscheid = ImInventurPosition['entscheide'][number]

const BASIS = '/pwa/admin/indirect-materials/inventuren'
const JSON_KOPF = { 'Content-Type': 'application/json' }

export async function getInventuren(status?: ImInventur['status']): Promise<ImInventur[]> {
  return (await apiFetch<Antwort<'ImInventuren'>>(status ? `${BASIS}?status=${status}` : BASIS)).inventuren
}

export function getInventur(countId: string): Promise<ImInventurDetail> {
  return apiFetch<ImInventurDetail>(`${BASIS}/${encodeURIComponent(countId)}`)
}

export function starteInventur(body: {
  ort_art: ImInventur['ort_art']; ort_id: string | null; assigned_staff_id: string | null; notiz: string | null
}): Promise<ImInventurDetail> {
  return apiFetch<ImInventurDetail>(BASIS, { method: 'POST', headers: JSON_KOPF, body: JSON.stringify(body) })
}

export function erfasseInventur(countId: string, body: InventurErfassung): Promise<ImInventurDetail> {
  return apiFetch<ImInventurDetail>(`${BASIS}/${encodeURIComponent(countId)}`, {
    method: 'PUT', headers: JSON_KOPF, body: JSON.stringify(body),
  })
}

export function schliesseInventurAb(countId: string, entscheide: Record<string, InventurEntscheid>): Promise<ImInventurDetail> {
  return apiFetch<ImInventurDetail>(`${BASIS}/${encodeURIComponent(countId)}/abschliessen`, {
    method: 'POST', headers: JSON_KOPF, body: JSON.stringify({ entscheide }),
  })
}

export function brecheInventurAb(countId: string): Promise<ImInventurDetail> {
  return apiFetch<ImInventurDetail>(`${BASIS}/${encodeURIComponent(countId)}/abbrechen`, { method: 'POST' })
}
