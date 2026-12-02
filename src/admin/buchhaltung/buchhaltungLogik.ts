// Reine Helfer des Buchhaltungsassistenten — docs/specs/buchhaltungs-chat-bexio.md §A4.
//
// Wie der Chat seine Einträge ordnet, welcher Beleg «dran» ist, Beschriftungen und
// die Eingabe eines Wissenseintrags — ohne DOM testbar (buchhaltungLogik.test.ts).
// Entschieden wird auf dem Server; hier wird nur gezeigt, was er sagt.

import type { BelegKarte, BelegNachricht, WissenEingabe } from '../../api/buchhaltung'

export type ChatEintrag =
  | { typ: 'beleg'; zeit: string; karte: BelegKarte }
  | { typ: 'nachricht'; zeit: string; nachricht: BelegNachricht }

/** Belege und Gespräch ohne Beleg in einer Spur, älteste zuerst (wie jeder Chat). */
export function chatSpur(belege: BelegKarte[], allgemein: BelegNachricht[]): ChatEintrag[] {
  const spur: ChatEintrag[] = [
    ...belege.map(k => ({ typ: 'beleg' as const, zeit: k.erfasst_am, karte: k })),
    ...allgemein.map(n => ({ typ: 'nachricht' as const, zeit: n.created_at, nachricht: n })),
  ]
  return spur.sort((a, b) => a.zeit.localeCompare(b.zeit))
}

/** Woran die nächste Nachricht geht: der gewählte Beleg, sonst der jüngste noch offene. */
export function aktiverBeleg(belege: BelegKarte[], gewaehlt: string | null): BelegKarte | null {
  if (gewaehlt) {
    const k = belege.find(b => b.id === gewaehlt)
    if (k && !k.gebucht) return k
  }
  const offen = belege.filter(b => !b.gebucht).sort((a, b) => b.erfasst_am.localeCompare(a.erfasst_am))
  return offen[0] ?? null
}

/** Solange ein Beleg gelesen wird oder auf bexio wartet, lädt der Chat nach. */
export function wartet(belege: BelegKarte[]): boolean {
  return belege.some(b => b.lese_status === 'laeuft' || (b.status === 'uebergeben' && !b.bexio_status))
}

export const HERKUNFT_LABEL: Record<string, string> = {
  regel: 'Regel',
  verlauf: 'wie zuletzt',
  ki: 'Vorschlag',
  hand: 'gewählt',
}

export function herkunftLabel(h: string | null | undefined): string {
  return h ? HERKUNFT_LABEL[h] ?? h : ''
}

export const BEXIO_LABEL: Record<string, string> = {
  ausgabe: 'In bexio verbucht',
  ausgabe_entwurf: 'In bexio als Entwurf',
  posteingang: 'Im bexio-Posteingang',
}

/** Kurzer Stand für den Kopf der Karte. */
export function standLabel(k: Pick<BelegKarte, 'lese_status' | 'gebucht' | 'status' | 'bexio_status'>): string {
  if (k.lese_status === 'laeuft') return 'wird gelesen…'
  if (k.lese_status === 'fehler') return 'nicht gelesen'
  if (k.bexio_status) return BEXIO_LABEL[k.bexio_status] ?? 'in bexio'
  if (k.status === 'uebergeben') return 'unterwegs zu bexio'
  if (k.gebucht) return 'gebucht'
  return 'zu buchen'
}

export function fmtChf(n: number | null | undefined, currency = 'CHF'): string {
  if (n === null || n === undefined || !Number.isFinite(n)) return '—'
  return `${currency} ${n.toLocaleString('de-CH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

export function zeilenBetrag(z: { net_amount: number; buchungsbetrag: number; anteil_prozent?: number | null }): string {
  const f = (n: number) => n.toLocaleString('de-CH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  if (z.anteil_prozent === null || z.anteil_prozent === undefined) return f(z.net_amount)
  return `${f(z.buchungsbetrag)} (${z.anteil_prozent} % von ${f(z.net_amount)})`
}

// ─── Wissen ──────────────────────────────────────────────────

export interface WissenEntwurf {
  text: string
  muster_name: string
  konto_no: string
  zahlungsweg: string
}

export const LEERES_WISSEN: WissenEntwurf = { text: '', muster_name: '', konto_no: '', zahlungsweg: '' }

const leer = (s: string): string | null => (s.trim() === '' ? null : s.trim())

/** Entwurf → Eingabe. Ein Satz oder ein Lieferant genügt; den Rest prüft der Server. */
export function wissenEingabe(e: WissenEntwurf): { eingabe: WissenEingabe; fehler: string | null } {
  if (!leer(e.text) && !leer(e.muster_name)) {
    return { eingabe: {}, fehler: 'Bitte beschreiben, was gelten soll — oder einen Lieferanten nennen.' }
  }
  return {
    eingabe: {
      text: leer(e.text), muster_name: leer(e.muster_name),
      konto_no: leer(e.konto_no), zahlungsweg: leer(e.zahlungsweg),
    },
    fehler: null,
  }
}
