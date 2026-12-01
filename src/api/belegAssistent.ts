// Beleg-Assistent (Modul `beleg_assistent`, setzt `kreditoren` voraus) —
// docs/specs/buchhaltungs-chat-bexio.md §5, §11.
//
// Der Assistent am Beleg: Zahlungsweg, Rückfragen, Konten mit Herkunft, Prüfung
// und der Hash, an den das Visum bindet (E2). Dazu die Regelliste (E9) und die
// erlaubten Konten. Alles unter `/pwa/admin/kreditoren`, Admin-Rolle, beide Module.
// Typen kommen aus dem Vertrag (`Antwort<'…'>`), nie von Hand.

import { apiFetch } from './client'
import type { Antwort } from './generated'

export type BelegAssistent = Antwort<'BelegAssistent'>
export type AssistentZeile = Antwort<'AssistentZeile'>
export type AssistentRueckfrage = Antwort<'BelegRueckfrage'>
export type AssistentPruefpunkt = Antwort<'BelegPruefpunkt'>
export type AssistentNachricht = Antwort<'BelegNachricht'>
export type KontierungsRegel = Antwort<'KontierungsRegel'>
export type Konto = Antwort<'AssistentKonto'>
export type Zahlungsweg = BelegAssistent['zahlungsweg']

export interface RegelEingabe {
  /** «Regel merken»: Lieferant, Konto, Zahlungsweg und Anteil aus diesem Beleg vorbelegen. */
  aus_beleg?: string
  bezeichnung?: string | null
  muster_uid?: string | null
  muster_name?: string | null
  muster_text?: string | null
  konto_no?: string | null
  zahlungsweg?: string | null
  anteil_prozent?: number | null
  bucket?: string | null
  hinweis?: string | null
  aktiv?: boolean
}

const BASE = '/pwa/admin/kreditoren'

export async function getBelegAssistent(billId: string): Promise<BelegAssistent> {
  return apiFetch<BelegAssistent>(`${BASE}/${encodeURIComponent(billId)}/assistent`)
}

/** Antwort auf eine Rückfrage. `zeile` (1-basiert) nur bei der Kontowahl einer Zeile. */
export async function beantworten(
  billId: string, schluessel: string, wert: string, zeile?: number | null,
): Promise<BelegAssistent> {
  return apiFetch<BelegAssistent>(`${BASE}/${encodeURIComponent(billId)}/assistent/antwort`, {
    method: 'POST',
    body: JSON.stringify({ schluessel, wert, ...(zeile ? { zeile } : {}) }),
  })
}

/** Korrektur im Freitext — ein KI-Aufruf, danach eine neue Fassung. */
export async function korrigieren(billId: string, text: string): Promise<BelegAssistent> {
  return apiFetch<BelegAssistent>(`${BASE}/${encodeURIComponent(billId)}/assistent/korrektur`, {
    method: 'POST',
    body: JSON.stringify({ text }),
  })
}

export async function listKonten(): Promise<Konto[]> {
  const res = await apiFetch<Antwort<'KontenListe'>>(`${BASE}/konten`)
  return res.konten ?? []
}

export async function listRegeln(): Promise<KontierungsRegel[]> {
  const res = await apiFetch<Antwort<'RegelListe'>>(`${BASE}/regeln`)
  return res.regeln ?? []
}

export async function regelAnlegen(eingabe: RegelEingabe): Promise<KontierungsRegel> {
  return apiFetch<KontierungsRegel>(`${BASE}/regeln`, { method: 'POST', body: JSON.stringify(eingabe) })
}

export async function regelAendern(id: string, eingabe: RegelEingabe): Promise<KontierungsRegel> {
  return apiFetch<KontierungsRegel>(`${BASE}/regeln/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body: JSON.stringify(eingabe),
  })
}

export async function regelLoeschen(id: string): Promise<void> {
  await apiFetch(`${BASE}/regeln/${encodeURIComponent(id)}`, { method: 'DELETE' })
}
