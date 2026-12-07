import { type FreePosition } from '../../api/admin'

// Zeilen und Prüfung der freien Rechnung (FreeInvoiceDialog.tsx) — rein.

/** Eine Zeile im Formular. Getrennt vom API-Typ, weil Mengen und Preise hier
 *  als Text leben — ein halb getipptes «12.» ist keine Zahl, und ein Feld, das
 *  beim Tippen gegen `Number()` läuft, springt einem unter den Fingern weg. */
export interface Zeile {
  text: string
  menge: string
  einheit: string
  einzelpreis: string
}

/** Komma und Punkt sind beide erlaubt — auf einer Schweizer Tastatur tippt man
 *  im Zweifel das Komma, und daran soll keine Rechnung scheitern. */
export function zahl(s: string): number {
  const n = Number(s.replace(',', '.').trim())
  return Number.isFinite(n) ? n : NaN
}

export function zeilenPruefen(zeilen: Zeile[]): { fehler: string | null; positionen: FreePosition[] } {
  const positionen: FreePosition[] = []

  for (const [i, z] of zeilen.entries()) {
    const nr = i + 1
    const text = z.text.trim()
    const menge = zahl(z.menge)
    const preis = zahl(z.einzelpreis)

    if (!text) return { fehler: `Position ${nr}: Beschreibung fehlt.`, positionen: [] }
    if (Number.isNaN(menge)) return { fehler: `Position ${nr}: Menge ist keine Zahl.`, positionen: [] }
    // Menge 0 wird nicht stillschweigend korrigiert: auf einer Rechnung ist das
    // ein Eingabefehler, und nach dem Versand fällt er niemandem mehr auf.
    if (menge === 0) return { fehler: `Position ${nr}: Menge 0 ergibt keine Zeile.`, positionen: [] }
    if (Number.isNaN(preis)) return { fehler: `Position ${nr}: Einzelpreis ist keine Zahl.`, positionen: [] }

    positionen.push({
      text,
      menge,
      einheit: z.einheit.trim() || 'Stk',
      einzelpreis: preis,
    })
  }

  if (!positionen.length) return { fehler: 'Mindestens eine Position.', positionen: [] }

  // Negative Einzelpreise sind erlaubt — eine Gutschriftszeile («Rabatt
  // Jahresabo, −200.00») ist auf einer Abo-Rechnung der Normalfall. Was nicht
  // geht, ist eine Rechnung, die unter dem Strich nichts fordert.
  const total = positionen.reduce((s, p) => s + p.menge * p.einzelpreis, 0)
  if (total <= 0) return { fehler: 'Das Total muss grösser als 0 sein.', positionen: [] }

  return { fehler: null, positionen }
}
