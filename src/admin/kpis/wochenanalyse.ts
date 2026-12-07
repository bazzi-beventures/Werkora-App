// Reine Helfer der Wochenanalyse-Karte (docs/specs/kennzahlen-assistent.md §3.2).
// Ohne React/DOM, unit-getestet in wochenanalyse.test.ts.
//
// Luca 2026-12-07: «es ist einfach zu viel ununterbrochener Text». Deshalb
// stehen die Wochenvergleiche als Kacheln (aus dem gerechneten Vergleich, nicht
// aus dem Text des Modells), das Gesamtbild als kurze Sätze untereinander und
// die Beträge im Text fett.

import type { KpiVergleichWert } from '../../api/admin/kpiAssistent'
import { chfKurz } from './chfKurz'

export type Tendenz = 'besser' | 'schlechter' | 'neutral'

export interface Kachel {
  label: string
  /** Hauptwert (Anzahl, sonst CHF), fertig formatiert. */
  wert: string
  /** Zweitwert (CHF neben einer Anzahl), fertig formatiert. */
  zusatz: string | null
  /** «+43 seit Vorwoche» bzw. «+CHF 138'030». */
  differenz: string
  tendenz: Tendenz
}

/** Kennzahlen, bei denen ein Anstieg gut ist. Alle übrigen im Vergleich sind
 *  Pendenzen (offene/überfällige Rechnungen, Mindestbestand, Wartungen,
 *  Garantiefälle, nicht Fakturiertes): steigen sie, ist das schlechter. */
const STEIGEN_IST_GUT = new Set(['offerten_offen_chf'])

function anzahl(v: number): string {
  return v.toLocaleString('de-CH', { maximumFractionDigits: 1 })
}

function format(v: number, einheit: string): string {
  return einheit === 'CHF' ? chfKurz(v) : anzahl(v)
}

function mitVorzeichen(v: number, einheit: string): string {
  const z = v > 0 ? '+' : v < 0 ? '−' : '±'
  return `${z}${format(Math.abs(v), einheit)}`
}

/** Je Kennzahl eine Kachel; Anzahl und Betrag derselben Kennzahl (gleiches
 *  Label) teilen sich eine. Nur, was sich bewegt hat — eine Kachel «±0» ist
 *  Lärm. Reihenfolge wie im Vergleich. */
export function kennzahlKacheln(werte: KpiVergleichWert[] | null | undefined): Kachel[] {
  const gruppen = new Map<string, KpiVergleichWert[]>()
  for (const w of werte ?? []) {
    const g = gruppen.get(w.label)
    if (g) g.push(w)
    else gruppen.set(w.label, [w])
  }
  const out: Kachel[] = []
  for (const [label, g] of gruppen) {
    if (!g.some(w => w.veraendert)) continue
    const haupt = g.find(w => w.einheit !== 'CHF') ?? g[0]
    const neben = g.find(w => w !== haupt) ?? null
    const tendenzVon = haupt.veraendert ? haupt : (neben ?? haupt)
    const gut = STEIGEN_IST_GUT.has(tendenzVon.kennzahl)
    const tendenz: Tendenz = tendenzVon.differenz === 0
      ? 'neutral'
      : (tendenzVon.differenz > 0) === gut ? 'besser' : 'schlechter'
    const diffs = [haupt, ...(neben ? [neben] : [])]
      .filter(w => w.veraendert)
      .map(w => mitVorzeichen(w.differenz, w.einheit))
    out.push({
      label,
      wert: format(haupt.jetzt, haupt.einheit),
      zusatz: neben ? format(neben.jetzt, neben.einheit) : null,
      differenz: diffs.join(' · '),
      tendenz,
    })
  }
  return out
}

/** Fliesstext in Sätze, je Satz eine Zeile. Getrennt wird nur nach Satzzeichen
 *  mit Leerzeichen und Grossbuchstaben danach — «CHF 0.0» und «z. B.» bleiben
 *  ganz (nach dem Punkt folgt eine Ziffer bzw. ein Kleinbuchstabe). */
export function saetze(text: string | null | undefined): string[] {
  return (text ?? '')
    .split(/(?<=[.!?])\s+(?=[A-ZÄÖÜ])/)
    .map(s => s.trim())
    .filter(Boolean)
}

export interface TextTeil {
  text: string
  betont: boolean
}

/** Beträge (CHF …) und Prozente im Text hervorheben, damit das Auge die Zahlen
 *  findet. Der Text selbst bleibt, wie das Modell ihn schrieb. */
export function betoneZahlen(text: string): TextTeil[] {
  const muster = /CHF\s?[−-]?\d[\d'’.,]*(?:\s?Mio\.)?|[−-]?\d[\d'’.,]*\s?%/g
  const out: TextTeil[] = []
  let pos = 0
  for (const m of text.matchAll(muster)) {
    const start = m.index ?? 0
    // Ein Satzpunkt am Ende gehört nicht zur Zahl («CHF 491'483.46.»).
    const treffer = m[0].replace(/[.,]$/, '')
    if (start > pos) out.push({ text: text.slice(pos, start), betont: false })
    out.push({ text: treffer, betont: true })
    pos = start + treffer.length
  }
  if (pos < text.length) out.push({ text: text.slice(pos), betont: false })
  return out
}
