// Reine Helfer des Beleg-Assistenten — docs/specs/buchhaltungs-chat-bexio.md §5.
//
// Beschriftungen, Sperrgründe des Visums und die Regel-Eingabe — ohne DOM testbar
// (belegAssistentLogik.test.ts). Entschieden wird auf dem Server; hier wird nur
// gezeigt, was er sagt.

import type {
  AssistentZeile, BelegAssistent, KontierungsRegel, RegelEingabe,
} from '../../api/belegAssistent'

export const HERKUNFT_LABEL: Record<string, string> = {
  regel: 'Regel',
  verlauf: 'Verlauf',
  ki: 'KI-Vorschlag',
  hand: 'von Hand',
}

/** Warum eine Herkunft so heisst — als Tooltip an der Marke. */
export const HERKUNFT_TITEL: Record<string, string> = {
  regel: 'Aus einer bestätigten Regel oder dem Vorschlagskonto des Lieferanten',
  verlauf: 'So wurde derselbe Lieferant zuletzt mehrmals visiert',
  ki: 'Vorschlag der KI — vor dem Visum bestätigen oder ein anderes Konto wählen',
  hand: 'Von Hand gewählt',
}

export function herkunftLabel(h: string | null | undefined): string {
  return h ? HERKUNFT_LABEL[h] ?? h : '—'
}

export const ZIEL_LABEL: Record<string, string> = {
  bill: 'Kreditorenrechnung in bexio',
  expense: 'Ausgabe in bexio (Entwurf)',
  ledger_entry: 'Buchung gegen Kontokorrent bzw. Kasse',
  inbox: 'Datei in den bexio-Posteingang',
}

/** «firmenkarte» → «Bezahlt mit der Firmenkarte»; die Beschriftungen liefert der Server. */
export function zahlungswegLabel(a: Pick<BelegAssistent, 'zahlungsweg' | 'zahlungswege'>): string {
  if (a.zahlungsweg === 'unklar') return 'noch offen'
  return a.zahlungswege.find(z => z.wert === a.zahlungsweg)?.label ?? a.zahlungsweg
}

/** Kurzform für die Liste: nur bezahlte Belege bekommen eine Marke. */
export const ZAHLUNGSWEG_KURZ: Record<string, string> = {
  firmenkonto: 'bezahlt · Konto',
  firmenkarte: 'bezahlt · Karte',
  inhaber: 'bezahlt · privat',
  bar: 'bezahlt · bar',
  unklar: 'Zahlungsweg?',
}

/** Was das Visum anhält — die Texte der sperrenden Prüfpunkte. */
export function sperrGruende(a: Pick<BelegAssistent, 'pruefung'> | null | undefined): string[] {
  return (a?.pruefung ?? []).filter(p => p.sperrt).map(p => p.text)
}

/** Betrag einer Zeile: mit Geschäftsanteil «44.95 (50 % von 89.90)». */
export function betragText(z: Pick<AssistentZeile, 'net_amount' | 'buchungsbetrag' | 'anteil_prozent'>): string {
  const f = (n: number) => n.toLocaleString('de-CH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  if (z.anteil_prozent === null || z.anteil_prozent === undefined) return f(z.net_amount)
  return `${f(z.buchungsbetrag)} (${z.anteil_prozent} % von ${f(z.net_amount)})`
}

/** Freitext-Antwort: getrimmt, leer = nichts senden. */
export function antwortText(s: string): string | null {
  const t = s.trim()
  return t === '' ? null : t
}

// ─── Regeln ──────────────────────────────────────────────────

export interface RegelEntwurf {
  bezeichnung: string
  muster_name: string
  muster_uid: string
  muster_text: string
  konto_no: string
  zahlungsweg: string
  anteil_prozent: string
}

export const LEERE_REGEL: RegelEntwurf = {
  bezeichnung: '', muster_name: '', muster_uid: '', muster_text: '', konto_no: '', zahlungsweg: '', anteil_prozent: '',
}

export function regelEntwurfAus(r: KontierungsRegel): RegelEntwurf {
  return {
    bezeichnung: r.bezeichnung,
    muster_name: r.muster_name ?? '',
    muster_uid: r.muster_uid ?? '',
    muster_text: r.muster_text ?? '',
    konto_no: r.konto_no,
    zahlungsweg: r.zahlungsweg ?? '',
    anteil_prozent: r.anteil_prozent === null || r.anteil_prozent === undefined ? '' : String(r.anteil_prozent),
  }
}

const leer = (s: string): string | null => (s.trim() === '' ? null : s.trim())

/**
 * Entwurf → Eingabe für den Server. `fehler` nennt, was offensichtlich nicht geht
 * (kein Lieferant, kein Konto, Anteil keine Zahl); der Rest prüft der Server.
 */
export function regelEingabe(e: RegelEntwurf): { eingabe: RegelEingabe; fehler: string[] } {
  const fehler: string[] = []
  if (!leer(e.muster_name) && !leer(e.muster_uid)) fehler.push('Lieferant (Name oder UID) fehlt')
  if (!/^\d{4}$/.test(e.konto_no.trim())) fehler.push('Konto fehlt')
  let anteil: number | null = null
  if (leer(e.anteil_prozent)) {
    anteil = Number(e.anteil_prozent.trim().replace('%', '').replace(',', '.'))
    if (!Number.isFinite(anteil) || anteil <= 0 || anteil > 100) fehler.push('Anteil: eine Zahl über 0 bis 100')
  }
  return {
    eingabe: {
      bezeichnung: leer(e.bezeichnung),
      muster_name: leer(e.muster_name),
      muster_uid: leer(e.muster_uid),
      muster_text: leer(e.muster_text),
      konto_no: e.konto_no.trim(),
      zahlungsweg: leer(e.zahlungsweg),
      anteil_prozent: anteil,
    },
    fehler,
  }
}
