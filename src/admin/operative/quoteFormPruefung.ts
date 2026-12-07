import { ApiError } from '../../api/client'

/** Fehlertext für den Lieferanten-PDF-Upload (OCR) — geteilt von Erstell- und Bearbeiten-Formular.
 *
 * Der OCR-Endpoint läuft lange (Mistral OCR + Retries). Bricht dabei die Verbindung ab,
 * liefert der Client ApiError(0) mit dem generischen Text "Keine Internetverbindung" —
 * was hier fast immer falsch ist: nicht das Gerät ist offline, sondern der Edge-Proxy
 * hat die Verbindung gekappt, während die Analyse noch lief. Deshalb hier ein eigener,
 * ehrlicher Text; nur wenn der Browser sich selbst als offline meldet, bleibt es bei
 * der Offline-Aussage. */
export function pdfUploadErrorMessage(err: unknown): string {
  if (err instanceof ApiError && err.status === 0) {
    return typeof navigator !== 'undefined' && navigator.onLine === false
      ? 'Keine Internetverbindung — die PDF konnte nicht gesendet werden. Bitte erneut versuchen.'
      : 'Die Verbindung zum Server ist abgebrochen, bevor die PDF-Analyse fertig war. Bitte erneut versuchen.'
  }
  if (err instanceof Error && err.message.trim()) return err.message
  return 'PDF-Extraktion fehlgeschlagen. Bitte erneut versuchen.'
}

/** Ist ein brauchbarer Fixpreis eingetippt? Bestimmt, ob das Material-%-Feld gesperrt
 *  wird — bewusst dieselbe Regel wie im Backend (`_normalize_fixed_price`): alles,
 *  was nicht als Zahl > 0 lesbar ist, heisst "kein Fixpreis". Sonst sperrte ein
 *  halb getippter Wert das Prozentfeld, ohne dass der Fixpreis je wirkt. */
export function hasFixedPrice(raw: string): boolean {
  return parseFloat(raw.replace(',', '.')) > 0
}

// Prüft die Skonto-Eingaben, sobald das Häkchen gesetzt ist. Gibt die Meldung zurück
// (null = in Ordnung). Reine Funktion, damit beide Formulare — Erstellen und
// Bearbeiten — dieselbe Regel benutzen und sie unit-testbar bleibt.
//
// Ohne Häkchen wird NICHT geprüft: die Felder dürfen dann stehenbleiben (ein erneutes
// Anhaken bringt die Werte zurück), gespeichert wird trotzdem kein Skonto.
//
// Die Grenzen spiegeln services/quote_service.py::normalize_skonto — weichen sie
// auseinander, meldet entweder das Formular etwas, das der Server akzeptiert, oder
// der Server lehnt etwas ab, das das Formular durchgelassen hat.
export function skontoValidationError(active: boolean, pct: string, days: string): string | null {
  if (!active) return null
  const p = pct.trim()
  if (!p) return 'Skonto ist aktiviert — bitte den Prozentsatz eintragen oder das Häkchen entfernen.'
  const pNum = Number(p.replace(',', '.'))
  if (!Number.isFinite(pNum) || pNum <= 0 || pNum > 100) {
    return 'Skonto-Prozentsatz muss eine Zahl über 0 und höchstens 100 sein.'
  }
  const d = days.trim()
  if (!d) return 'Skonto ist aktiviert — bitte die Zahlungsfrist in Tagen eintragen oder das Häkchen entfernen.'
  const dNum = Number(d.replace(',', '.'))
  if (!Number.isFinite(dNum) || dNum < 0) return 'Zahlungsfrist muss eine Zahl ab 0 Tagen sein.'
  return null
}
