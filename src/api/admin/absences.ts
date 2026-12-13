// Absenzen (Ferien/Krankheit): Liste, Entscheid, Ferienanspruch.
// Teil des api/admin/-Barrels (Charge H1): eine Datei je Domäne, gebündelt in
// index.ts — bestehende `from '../api/admin'`-Importe bleiben damit gültig.

import { apiFetch } from '../client'
import type { Befund } from './ferienplanung'

export interface Absence {
  id: string
  /** Fehlt bei älterem Server. */
  staff_id?: string | null
  staff_name: string
  absence_type: string
  start_date: string
  end_date: string
  /** Halber Tag (WW-93): 'am' Vormittag, 'pm' Nachmittag, null/fehlt = ganzer Tag. */
  half_day?: 'am' | 'pm' | null
  /** Teil-Arbeitsunfähigkeit in % (Krankheit/Unfall), null = ganz. */
  anteil_prozent?: number | null
  /** Arztzeugnis / Marschbefehl / Unfallmeldung liegt vor. */
  beleg_vorhanden?: boolean
  status: string
  note: string | null
  /** Kann ICH über diesen Antrag entscheiden? `null` = ja; sonst warum nicht:
   *  `own` (eigener Antrag) oder `no_right` (Modus «nur Berechtigte»).
   *  Fehlt das Feld (älterer Server), gilt «ja». */
  decide_block?: 'own' | 'no_right' | null
  /** Ferienplanung (Modul `ferienplanung`): Befunde des offenen Antrags gegen
   *  Sperrfristen und Regeln. Fehlt ohne Modul. */
  befunde?: Befund[]
}

/** Warum ich über einen Antrag nicht entscheiden kann (`Absence.decide_block`).
 *  Eine Liste für Admin-App und Mitarbeiter-App. */
export const DECIDE_BLOCK_TEXT: Record<string, string> = {
  own: 'Eigener Antrag — gibt jemand anderes frei',
  no_right: 'Freigabe durch berechtigte Personen',
}

export async function getAdminAbsences(status?: string): Promise<Absence[]> {
  const q = status ? `?status=${status}` : ''
  return apiFetch<Absence[]>(`/pwa/admin/absences${q}`)
}

/** `overrideGrund`: Begründung, wenn ein harter Befund der Ferienplanung bewusst
 *  übersteuert wird (wird an der Absenz festgehalten). */
export async function approveAbsence(id: string, note?: string, overrideGrund?: string): Promise<void> {
  await apiFetch(`/pwa/admin/absences/${id}/approve`, {
    method: 'POST',
    body: JSON.stringify({ note, ...(overrideGrund ? { override_grund: overrideGrund } : {}) }),
  })
}

export async function rejectAbsence(id: string, note?: string): Promise<void> {
  await apiFetch(`/pwa/admin/absences/${id}/reject`, {
    method: 'POST',
    body: JSON.stringify({ note }),
  })
}


/** Felder, mit denen das Büro eine Absenz erfasst oder ändert (Paket 2) — Request-Body,
 *  Spiegel von `AbsenzErfassen`/`AbsenzAendern` in agents/routers/admin_absenzen.py. */
interface AbsenzFelderBody {
  absence_type: string
  date_start: string
  date_end: string
  half_day?: 'am' | 'pm' | null
  comment?: string
  anteil_prozent?: number | null
  beleg_vorhanden?: boolean
}

/** Das Büro erfasst für eine Person — die Absenz gilt sofort (genehmigt). */
export type AbsenzFelder = AbsenzFelderBody

export async function createAbsenceAdmin(staffId: string, felder: AbsenzFelder): Promise<void> {
  await apiFetch('/pwa/admin/absences', { method: 'POST', body: JSON.stringify({ staff_id: staffId, ...felder }) })
}

export async function updateAbsenceAdmin(id: string, felder: AbsenzFelder): Promise<void> {
  await apiFetch(`/pwa/admin/absences/${id}`, { method: 'PATCH', body: JSON.stringify(felder) })
}

export async function deleteAbsenceAdmin(id: string): Promise<void> {
  await apiFetch(`/pwa/admin/absences/${id}`, { method: 'DELETE' })
}
