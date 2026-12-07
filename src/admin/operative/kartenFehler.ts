// Welche MapLibre-Fehler blenden eine Admin-Karte aus? (Auftragskarte, Hagel-Dispo)
//
// MapLibre meldet über `map.on('error')` alles: einen fehlenden Worker, einen
// nicht ladbaren Stil — aber auch jede einzelne Kachel, Schrift oder jedes
// Symbol, das beim Kartendienst (swisstopo) gerade nicht kommt. Die Karte zeichnet
// danach trotzdem fertig, nur fehlt dort ein Stück Hintergrund. Bis 2026-12 hat
// jeder `error` die ganze Karte durch «Karte konnte nicht geladen werden»
// ersetzt; ein einziger Kachel-Aussetzer reichte, und die Konsole sagte nichts.
//
// Darum: fatal ist nur, was vor dem `load` ohne Quelle/Kachel kommt (Worker,
// Stil, Netz zum Stil). Alles andere landet als Warnung in der Konsole. Der Grund
// eines fatalen Fehlers steht klein im Hinweis — ein Screenshot reicht dann.

export type KartenFehlerEreignis = {
  error?: { message?: string } | null
  sourceId?: string
  tile?: unknown
}

/** Grund als Text, wenn der Fehler die Karte unbrauchbar macht — sonst `null`. */
export function fatalerKartenFehler(e: KartenFehlerEreignis, geladen: boolean): string | null {
  if (geladen || e.sourceId || e.tile) return null
  return e.error?.message?.trim() || 'unbekannter Fehler'
}

/** Für `map.on('error', …)`: fatale Fehler melden, den Rest nur protokollieren. */
export function kartenFehlerBehandeln(
  e: KartenFehlerEreignis,
  geladen: boolean,
  melden: (grund: string) => void,
): void {
  const grund = fatalerKartenFehler(e, geladen)
  if (grund) {
    console.error('Karte nicht geladen:', e.error ?? e)
    melden(grund)
  } else {
    console.warn('Karte: Teil nicht geladen', e.sourceId ?? '', e.error ?? e)
  }
}
