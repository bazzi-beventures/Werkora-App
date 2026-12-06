/**
 * Aussehen der Werkora News: ein Symbol und eine Farbe je Bereich, dazu die Saison
 * einer Ausgabe (docs/specs/werkora-news.md §7).
 *
 * Die Bereichsnamen kommen vom Server (`services/news_bereiche.py`); ein Name, der
 * hier fehlt, bekommt das neutrale Symbol — die Seite bricht nie an einem neuen
 * Bereich. Die Saison hängt allein am Freigabedatum: eine Dezember-Ausgabe ist
 * weihnachtlich, alle anderen nicht. Kein Schalter, nichts zum Zurückstellen.
 */
export interface BereichStil {
  symbol: string
  /** Farbton (HSL-Hue) für Kreis und Randlinie. */
  farbton: number
}

const STIL: Record<string, BereichStil> = {
  'Für alle': { symbol: '✨', farbton: 45 },
  Zeiterfassung: { symbol: '⏱️', farbton: 200 },
  Einsatzplanung: { symbol: '📅', farbton: 265 },
  Offerten: { symbol: '📝', farbton: 25 },
  Rechnungen: { symbol: '🧾', farbton: 150 },
  Buchhaltung: { symbol: '📊', farbton: 175 },
  'Personal und Ferien': { symbol: '🏖️', farbton: 330 },
  'Dashboard und Kennzahlen': { symbol: '📈', farbton: 215 },
  'Material und Lager': { symbol: '📦', farbton: 35 },
  'Mail und Büro': { symbol: '✉️', farbton: 190 },
  'Hilfe und Support': { symbol: '💬', farbton: 280 },
}

const NEUTRAL: BereichStil = { symbol: '🔹', farbton: 210 }

export function bereichStil(name: string): BereichStil {
  return STIL[name] ?? NEUTRAL
}

export type Saison = 'weihnachten' | null

/** `freigegeben_am` als ISO-Datum (YYYY-MM-DD). */
export function saison(freigegebenAm: string): Saison {
  return freigegebenAm.slice(5, 7) === '12' ? 'weihnachten' : null
}

export function anzahlText(n: number): string {
  return n === 1 ? '1 Neuerung für euch' : `${n} Neuerungen für euch`
}
