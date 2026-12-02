// Buchhaltungsassistent (Modul `beleg_assistent`, setzt `kreditoren` voraus) —
// docs/specs/buchhaltungs-chat-bexio.md Teil A.
//
// Ein Chat: Belege hochladen (über `uploadKreditoren`), die KI schlägt vor, das Büro
// korrigiert im Gespräch und bucht direkt nach bexio — ohne Visum. Dazu das Wissen
// (Reiter «Regeln») und der Kontenplan. Typen aus dem Vertrag (`Antwort<'…'>`).

import { apiFetch } from './client'
import type { Antwort } from './generated'

export type BelegKarte = Antwort<'BelegKarte'>
export type BelegNachricht = Antwort<'BelegNachricht'>
export type BelegRueckfrage = Antwort<'BelegRueckfrage'>
export type BuchhaltungVerlauf = Antwort<'BuchhaltungVerlauf'>
export type ChatAntwort = Antwort<'BuchhaltungChatAntwort'>
export type WissenEintrag = Antwort<'WissenEintrag'>
export type Konto = Antwort<'AssistentKonto'>
export type KontenListe = Antwort<'KontenListe'>
export type HistorieEintrag = Antwort<'HistorieEintrag'>
export type BuchhaltungHistorie = Antwort<'BuchhaltungHistorie'>

export interface WissenEingabe {
  text?: string | null
  muster_name?: string | null
  muster_uid?: string | null
  muster_text?: string | null
  konto_no?: string | null
  zahlungsweg?: string | null
  anteil_prozent?: number | null
  aktiv?: boolean
}

const BASE = '/pwa/admin/buchhaltung'

export async function getVerlauf(): Promise<BuchhaltungVerlauf> {
  return apiFetch<BuchhaltungVerlauf>(`${BASE}/verlauf`)
}

/** Gebuchte Belege (Reiter «Verlauf»), zuletzt gebuchte zuerst; `q` sucht Lieferant, Nummer, Betrag. */
export async function getHistorie(q = ''): Promise<BuchhaltungHistorie> {
  const t = q.trim()
  return apiFetch<BuchhaltungHistorie>(`${BASE}/historie${t ? `?q=${encodeURIComponent(t)}` : ''}`)
}

/** Ein Beleg als Karte — für den Verlauf (gebucht: nur ansehen). */
export async function getBeleg(billId: string): Promise<BelegKarte> {
  return apiFetch<BelegKarte>(`${BASE}/belege/${encodeURIComponent(billId)}`)
}

/** Eine Nachricht — zu einem Beleg (`billId`) oder allgemein («merk dir …»). */
export async function sendeNachricht(text: string, billId?: string | null): Promise<ChatAntwort> {
  return apiFetch<ChatAntwort>(`${BASE}/nachricht`, {
    method: 'POST',
    body: JSON.stringify({ text, ...(billId ? { bill_id: billId } : {}) }),
  })
}

/** Auswahl ohne KI: Zahlungsweg, Konto einer Zeile (1-basiert), Projekt, Anteil, bexio-Bankkonto. */
export async function waehle(
  billId: string, schluessel: string, wert: string, zeile?: number | null,
): Promise<BelegKarte> {
  return apiFetch<BelegKarte>(`${BASE}/belege/${encodeURIComponent(billId)}/antwort`, {
    method: 'POST',
    body: JSON.stringify({ schluessel, wert, ...(zeile ? { zeile } : {}) }),
  })
}

/** Buchen — nur die gezeigte Fassung (`kontierung_hash`), sonst 409. */
export async function buche(billId: string, kontierungHash: string): Promise<BelegKarte> {
  return apiFetch<BelegKarte>(`${BASE}/belege/${encodeURIComponent(billId)}/buchen`, {
    method: 'POST',
    body: JSON.stringify({ kontierung_hash: kontierungHash }),
  })
}

export async function verwirf(billId: string): Promise<void> {
  await apiFetch(`${BASE}/belege/${encodeURIComponent(billId)}/verwerfen`, { method: 'POST' })
}

/** Kontenplan (bexio, sonst Standard). `neu`: bexio frisch laden. */
export async function getKonten(neu = false): Promise<KontenListe> {
  return apiFetch<KontenListe>(`${BASE}/konten${neu ? '?neu=true' : ''}`)
}

export async function listWissen(): Promise<WissenEintrag[]> {
  const res = await apiFetch<Antwort<'WissenListe'>>(`${BASE}/regeln`)
  return res.regeln ?? []
}

export async function wissenAnlegen(eingabe: WissenEingabe): Promise<WissenEintrag> {
  return apiFetch<WissenEintrag>(`${BASE}/regeln`, { method: 'POST', body: JSON.stringify(eingabe) })
}

export async function wissenAendern(id: string, eingabe: WissenEingabe): Promise<WissenEintrag> {
  return apiFetch<WissenEintrag>(`${BASE}/regeln/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body: JSON.stringify(eingabe),
  })
}

export async function wissenLoeschen(id: string): Promise<void> {
  await apiFetch(`${BASE}/regeln/${encodeURIComponent(id)}`, { method: 'DELETE' })
}
