// Zeitschätzung für das Einlesen einer Lieferanten-PDF (PdfMeldungen.tsx).
//
// Der Server meldet keinen Zwischenstand — die Anzeige schätzt aus der gemessenen Dauer
// der Route `extract-pdf` (30 Tage bis 24.12.2026: 168 Läufe, Schnitt 8,5 s, Maximum 42 s).

/** Übliche Dauer, gerundet — steht so im Text. */
export const UEBLICH_S = 10
/** Ab hier sagt die Anzeige, dass es länger dauert als üblich. */
export const LANGSAM_S = 20
/** Weiter läuft der Balken nie: voll ist er erst, wenn das Ergebnis da ist. */
export const BALKEN_MAX_PCT = 95

/** Füllstand in Prozent: anfangs zügig, dann immer langsamer auf BALKEN_MAX_PCT zu. */
export function balkenPct(sekunden: number): number {
  return Math.floor(BALKEN_MAX_PCT * (1 - Math.exp(-Math.max(0, sekunden) / (UEBLICH_S * 0.6))))
}

export function leseText(sekunden: number): string {
  return sekunden >= LANGSAM_S
    ? 'Dauert länger als üblich, läuft noch. Bitte das Fenster offen lassen.'
    : `Dauert meist rund ${UEBLICH_S} Sekunden. Danach öffnet sich das Prüf-Fenster.`
}
