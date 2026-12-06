// Büro-Assistent (Modul `buero_assistent`) — docs/specs/buero-assistent-chat.md.
//
// Ein Chat, der Mails des Eingangs und den Werkora-Kontext durchsucht und eine Antwort
// zum Kopieren vorschlägt. Gesendet wird nichts. Typen aus dem Vertrag (`Antwort<'…'>`).

import { apiFetch } from './client'
import type { Antwort } from './generated'

export type Gespraech = Antwort<'AssistentGespraech'>
export type Nachricht = Antwort<'AssistentNachricht'>
export type GespraechListe = Antwort<'AssistentGespraechListe'>
export type GespraechDetail = Antwort<'AssistentGespraechDetail'>
export type FrageAntwort = Antwort<'AssistentFrageAntwort'>

export interface FrageEingabe {
  text: string
  gespraech_id?: string | null
  mail_item_id?: string | null
  /** Eine Mail, die nicht im Eingang liegt — geht nur an den Assistenten, wird nicht gespeichert. */
  mail_text?: string | null
}

const BASE = '/pwa/admin/assistent'

export async function listeGespraeche(q = ''): Promise<GespraechListe> {
  const t = q.trim()
  return apiFetch<GespraechListe>(`${BASE}/gespraeche${t ? `?q=${encodeURIComponent(t)}` : ''}`)
}

export async function ladeGespraech(id: string): Promise<GespraechDetail> {
  return apiFetch<GespraechDetail>(`${BASE}/gespraeche/${encodeURIComponent(id)}`)
}

export async function loescheGespraech(id: string): Promise<void> {
  await apiFetch(`${BASE}/gespraeche/${encodeURIComponent(id)}`, { method: 'DELETE' })
}

/** Eine Frage — antwortet, wenn der Assistent fertig ist (Suchen, Lesen, Entwurf). */
export async function stelleFrage(eingabe: FrageEingabe): Promise<FrageAntwort> {
  const body: Record<string, string> = { text: eingabe.text }
  if (eingabe.gespraech_id) body.gespraech_id = eingabe.gespraech_id
  if (eingabe.mail_item_id) body.mail_item_id = eingabe.mail_item_id
  if (eingabe.mail_text?.trim()) body.mail_text = eingabe.mail_text
  return apiFetch<FrageAntwort>(`${BASE}/frage`, { method: 'POST', body: JSON.stringify(body), timeoutMs: 120_000 })
}

/** Betreff/Text eines Entwurfs ändern oder als erledigt markieren. */
export async function aendereEntwurf(
  nachrichtId: string, aenderung: { betreff?: string; text?: string; erledigt?: boolean },
): Promise<Nachricht> {
  return apiFetch<Nachricht>(`${BASE}/nachrichten/${encodeURIComponent(nachrichtId)}`, {
    method: 'PATCH', body: JSON.stringify(aenderung),
  })
}
