// Admin-Dashboard: Kennzahlen-Kacheln, offene Posten, überfällige Projekte.
// Teil des api/admin/-Barrels (Charge H1): eine Datei je Domäne, gebündelt in
// index.ts — bestehende `from '../api/admin'`-Importe bleiben damit gültig.

import { apiFetch, apiUrl } from '../client'
import type { Antwort } from '../generated'

export interface AdminDashboard {
  pending_corrections: number
  pending_absences: number
  open_invoices: number
  /** Rechnungen erstellt, nie versendet (ausstehend/offen) — Kachel «Rechnungsentwürfe».
   *  Optional: ein älterer Server liefert das Feld nicht. */
  draft_invoices?: number
  open_sessions: number
  draft_quotes: number
  quotes_pending_reminder: number
  invoices_pending_action: number
  pending_approvals: number
  /** `null` = konnte nicht gelesen werden. Die Kachel zeigt dann «—» statt einer
   *  Zahl, die nur so aussieht, als wüsste man sie (Spec
   *  kachel-projekte-ueberfaellig.md §3.2). */
  projects_overdue: number | null
  pending_drafts: number
  /** Offene Lieferscheine im Eingang — `null` ohne Modul `lieferschein_erfassung`. */
  pending_delivery_notes?: number | null
  /** Offene Mails im Eingang (docs/specs/mail-eingang-triage.md) — `null` ohne
   *  Modul `mail_eingang` für dieses Konto. */
  pending_mail_eingang?: number | null
  recently_accepted_quotes: number
  recently_rejected_quotes: number
  my_open_tasks?: number
  /** Ungezählte Positionen über alle offenen Zählungen — die eigenen zuerst.
   *  `null` heisst «dieser Betrieb führt kein Lager»: Die Kachel fehlt dann
   *  ganz, statt eine 0 zu zeigen, die nichts bedeutet. */
  inventory_count_open_items?: number | null
  /** Die Zählung, in die ein Tipp auf die Kachel führt. */
  inventory_count_open_id?: string | null
  inventory_below_min?: number | null
  /** Betriebsmaterial (Spec indirect-materials.md §6.5): unbestätigte Übergaben plus
   *  offene Meldungen aus der App. `null` ohne Modul «Lager» oder Beta-Flag. */
  indirect_materials_offen?: number | null
  /** Wohin die Kachel springt: die Übergaben, solange welche offen sind, sonst die Meldungen. */
  indirect_materials_ziel?: 'uebergaben' | 'meldungen' | 'inventuren' | 'termine' | null
  /** Datensicherung fällig (datensicherung-v3 §5.8): 1 fällig, 0 nicht. `null` ohne Modul,
   *  ohne Geschäftsleitung oder ohne Rhythmus, den der Betrieb gewählt hat. */
  datensicherung_faellig?: number | null
}

export interface OverdueProject {
  id: string
  name: string
  customer_name: string | null
  start_date: string | null
  end_date: string | null
  start_time: string | null
  end_time: string | null
  /** `ueberfaellig` = Termin vorbei, weder Rapport noch Rechnung (zählt die
   *  Kachel); `abschlussreif` = Rapport/Rechnung da, nie geschlossen. Projekte
   *  mit offener Offerte liefert der Server gar nicht (Spec
   *  kachel-projekte-ueberfaellig.md §3.3). Fehlt bei einem alten Server. */
  gruppe?: 'ueberfaellig' | 'abschlussreif'
  /** Spätestes Ende über ALLE Termine — der Spiegel oben ist der Ersttermin. */
  last_end?: string | null
  termin_count?: number
  datum_pruefen?: boolean
  /** Projektleiter des Projekts — Filter im Panel. Fehlt bei einem alten Server. */
  projektleiter_id?: string | null
}

export async function getOverdueProjects(): Promise<OverdueProject[]> {
  return apiFetch<OverdueProject[]>('/pwa/admin/projects/overdue')
}

export interface PendingApproval {
  id: string
  title: string
  filename: string
  storage_path?: string | null
  mime_type: string | null
  requested_by_name: string | null
  created_at: string
  project_id: string
  project_name: string | null
}

export async function getPendingApprovals(): Promise<PendingApproval[]> {
  return apiFetch<PendingApproval[]>('/pwa/admin/approvals/pending')
}

export async function approveApproval(id: string, note?: string): Promise<void> {
  await apiFetch(`/pwa/admin/approvals/${id}/approve`, {
    method: 'POST',
    body: JSON.stringify({ note: note ?? null }),
  })
}

export async function rejectApproval(id: string, note?: string): Promise<void> {
  await apiFetch(`/pwa/admin/approvals/${id}/reject`, {
    method: 'POST',
    body: JSON.stringify({ note: note ?? null }),
  })
}

/** Überfällige Rechnung (gesendet, ≥ 30 Tage offen) — generiert aus `FaelligeRechnung`. */
export type PendingActionInvoice = Antwort<'FaelligeRechnung'>

/** Offerte zum Erinnern (≥ 14 Tage offen) — generiert aus `OfferteZumErinnern`. */
export type PendingReminderQuote = Antwort<'OfferteZumErinnern'>

export async function getAdminDashboard(): Promise<AdminDashboard> {
  return apiFetch<AdminDashboard>('/pwa/admin/dashboard')
}

export async function getPendingReminderQuotes(): Promise<PendingReminderQuote[]> {
  return apiFetch<PendingReminderQuote[]>('/pwa/admin/quotes/pending-reminders')
}

export async function sendQuoteReminder(quoteId: number): Promise<void> {
  await apiFetch(`/pwa/admin/quotes/${quoteId}/send-reminder`, { method: 'POST' })
}

/** «Ohne Mail erledigen»: die Offerte verlässt die Erinnerungsliste, der Kunde
 *  bekommt nichts (z.B. schon telefonisch nachgefasst). */
export async function dismissQuoteReminder(quoteId: number): Promise<void> {
  await apiFetch(`/pwa/admin/quotes/${quoteId}/dismiss-reminder`, { method: 'POST' })
}

export async function getPendingActionInvoices(): Promise<PendingActionInvoice[]> {
  return apiFetch<PendingActionInvoice[]>('/pwa/admin/invoices/pending-action')
}

export async function sendZahlungserinnerung(invoiceId: number): Promise<void> {
  await apiFetch(`/pwa/admin/invoices/${invoiceId}/send-zahlungserinnerung`, { method: 'POST' })
}

export async function sendMahnung(invoiceId: number): Promise<void> {
  await apiFetch(`/pwa/admin/invoices/${invoiceId}/send-mahnung`, { method: 'POST' })
}

/** Mahnstufe — dieselben zwei Stufen wie beim Mail-Versand. */
export type MahnStufe = 'zahlungserinnerung' | 'mahnung'

/**
 * Zahlungserinnerung/Mahnung als Brief-PDF (WW-35, docs/specs/mahnung-papier.md).
 * Eine URL statt eines Fetch: das PDF öffnet sich per Link in einem neuen Tab
 * (Cookie-Auth wie beim Papier-Rapport), und ein `window.open` nach einem
 * `await` hielte der Popup-Blocker auf. Der Abruf vermerkt nichts.
 */
export function mahnschreibenPdfUrl(invoiceId: number, stufe: MahnStufe): string {
  return apiUrl(`/pwa/admin/invoices/${invoiceId}/mahnschreiben.pdf?stufe=${stufe}`)
}

/** Vermerkt den Postversand — setzt dieselbe Spalte wie der Mail-Versand. */
export async function markReminderSentByPost(invoiceId: number, stufe: MahnStufe): Promise<void> {
  await apiFetch(`/pwa/admin/invoices/${invoiceId}/mark-reminder-sent`, {
    method: 'POST',
    body: JSON.stringify({ stufe }),
  })
}
