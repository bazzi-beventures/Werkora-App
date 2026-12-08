// Datenübergabe an Werkora — docs/specs/datenuebergabe.md (Modul `datenuebergabe`).
//
// Zwei Seiten: der Betrieb lädt in app.werkora.ch hoch («Daten an Werkora»), der
// Betreiber holt auf admin.werkora.ch ab («Datenübergaben»). Typen aus dem Vertrag.
import { apiFetch, apiFormFetch, apiUrl } from './client'
import type { Antwort } from './generated'

export type DatenuebergabeApp = Antwort<'DatenuebergabeApp'>
export type DatenuebergabeDatei = Antwort<'DatenuebergabeDatei'>
export type DatenuebergabeUpload = Antwort<'DatenuebergabeUpload'>
export type DatenuebergabeZeile = Antwort<'DatenuebergabeZeile'>
export type DatenuebergabeDetail = Antwort<'DatenuebergabeDetail'>
export type DatenuebergabeKategorie = Antwort<'DatenuebergabeKategorie'>
export type DatenuebergabeStatus = DatenuebergabeZeile['status']

// ── Betrieb ─────────────────────────────────────────────────────────────────

export function ladeDatenuebergabe(): Promise<DatenuebergabeApp> {
  return apiFetch<DatenuebergabeApp>('/pwa/admin/datenuebergabe')
}

export function sendeDateien(kategorie: string, hinweis: string, dateien: File[]): Promise<DatenuebergabeUpload> {
  const form = new FormData()
  form.append('kategorie', kategorie)
  form.append('hinweis', hinweis)
  for (const d of dateien) form.append('dateien', d)
  return apiFormFetch<DatenuebergabeUpload>('/pwa/admin/datenuebergabe/dateien', form)
}

// ── Betreiber ───────────────────────────────────────────────────────────────

const BASE = '/pwa/superadmin/datenuebergaben'

export type DatenuebergabeListe = Antwort<'DatenuebergabeListe'>

export function listeDatenuebergaben(status?: DatenuebergabeStatus): Promise<DatenuebergabeListe> {
  return apiFetch<DatenuebergabeListe>(status ? `${BASE}?status=${status}` : BASE)
}

export async function neueDatenuebergabenZahl(): Promise<number> {
  return (await apiFetch<Antwort<'DatenuebergabeNeuZahl'>>(`${BASE}/neu-zahl`)).anzahl
}

export function ladeDatenuebergabeDetail(id: string): Promise<DatenuebergabeDetail> {
  return apiFetch<DatenuebergabeDetail>(`${BASE}/${encodeURIComponent(id)}`)
}

export function legeDatenuebergabeAn(betriebId: string, erwartet: string[], notiz: string): Promise<DatenuebergabeZeile> {
  return apiFetch<DatenuebergabeZeile>(BASE, {
    method: 'POST', body: JSON.stringify({ betrieb_id: betriebId, erwartet, notiz: notiz || null }),
  })
}

export function aendereDatenuebergabe(id: string, felder: { erwartet?: string[]; notiz?: string | null }): Promise<DatenuebergabeDetail> {
  return apiFetch<DatenuebergabeDetail>(`${BASE}/${encodeURIComponent(id)}`, {
    method: 'PATCH', body: JSON.stringify(felder),
  })
}

export function schliesseDatenuebergabe(id: string): Promise<DatenuebergabeDetail> {
  return apiFetch<DatenuebergabeDetail>(`${BASE}/${encodeURIComponent(id)}/schliessen`, { method: 'POST' })
}

export function oeffneDatenuebergabe(id: string): Promise<DatenuebergabeDetail> {
  return apiFetch<DatenuebergabeDetail>(`${BASE}/${encodeURIComponent(id)}/oeffnen`, { method: 'POST' })
}

export async function loescheDatenuebergabeDatei(id: string, dateiId: string): Promise<void> {
  await apiFetch(`${BASE}/${encodeURIComponent(id)}/dateien/${encodeURIComponent(dateiId)}`, { method: 'DELETE' })
}

/** Download über die Betreiber-Sitzung, immer als Anhang — nie eine signierte URL (Spec E9). */
export function datenuebergabeDateiUrl(id: string, dateiId: string): string {
  return apiUrl(`${BASE}/${encodeURIComponent(id)}/dateien/${encodeURIComponent(dateiId)}`)
}

export const STATUS_TEXT: Record<DatenuebergabeStatus, string> = {
  offen: 'offen',
  geschlossen: 'abgeschlossen',
  geloescht: 'gelöscht',
}

/** Query-Key der Betreiber-Liste; das Detail lädt sie nach jeder Aktion mit nach. */
export const LISTE_KEY = ['datenuebergaben'] as const

/** «betrieb:<konto>» → «Betrieb» — die Konto-id sagt hier niemandem etwas. */
export function werText(wer: string): string {
  if (wer.startsWith('betrieb:')) return 'Betrieb'
  if (wer.startsWith('betreiber:')) return 'Werkora'
  return wer === 'system' ? 'System' : wer
}

/** Alte Excel-Dateien (OLE2) können Makros tragen, die die Typprüfung nicht sieht. */
export const istAltesExcel = (name: string): boolean => /\.xls$/i.test(name)

/** «DU-12» — dieselbe Kennung wie in Push und Mail. */
export const duLabel = (nr: number | null | undefined): string => `DU-${nr ?? '?'}`

export function groesse(bytes: number | null | undefined): string {
  if (!bytes) return ''
  return bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`
}
