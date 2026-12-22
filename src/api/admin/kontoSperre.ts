// Benutzer sperren/entsperren (agents/routers/admin_users_sperre.py): Sperren meldet
// überall ab und entfernt Passkeys, offene PIN und Push-Abos.
import { apiFetch } from '../client'
import type { Antwort } from '../generated'
import type { AuthUser } from './users'

/** Gesperrte Konten — `GET /admin/users` liefert nur aktive. Ohne Ausgetretene. */
export async function listGesperrte(): Promise<AuthUser[]> {
  const res = await apiFetch<Antwort<'GesperrteKonten'>>('/pwa/admin/users/gesperrt')
  return (res?.konten ?? []).map(k => ({ ...k, is_active: false }))
}

export async function sperreBenutzer(id: string): Promise<Antwort<'Erledigt'>> {
  return apiFetch<Antwort<'Erledigt'>>(`/pwa/admin/users/${encodeURIComponent(id)}/sperren`, { method: 'POST' })
}

export async function entsperreBenutzer(id: string): Promise<Antwort<'Erledigt'>> {
  return apiFetch<Antwort<'Erledigt'>>(`/pwa/admin/users/${encodeURIComponent(id)}/entsperren`, { method: 'POST' })
}
