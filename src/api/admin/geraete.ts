// Geräte eines Benutzers (agents/routers/admin_users_geraete.py).
import { apiFetch } from '../client'
import type { Antwort } from '../generated'

export type Geraet = Antwort<'Geraet'>

const pfad = (userId: string) => `/pwa/admin/users/${encodeURIComponent(userId)}/geraete`

export async function listGeraete(userId: string): Promise<Geraet[]> {
  return (await apiFetch<Antwort<'GeraeteListe'>>(pfad(userId))).geraete
}

export async function entferneGeraet(userId: string, geraetId: string): Promise<Antwort<'Erledigt'>> {
  return apiFetch<Antwort<'Erledigt'>>(`${pfad(userId)}/${encodeURIComponent(geraetId)}/entfernen`, { method: 'POST' })
}
