// CC-Liste der Versand-Dialoge (CcEmailRows.tsx) — rein.

/** CC-Adressen eines Versand-Dialogs, wie sie an den Server und in die Meldung
 *  gehen: getrimmt, ohne die leeren Zeilen, die «+ CC» anlegt. Die fachliche
 *  Bereinigung (Doppelte, Header-Injection) macht der Server. */
export function cleanCcList(list: string[]): string[] {
  return list.map(a => a.trim()).filter(Boolean)
}

/** «an x (CC: a, b)» — Empfänger-Teil der Erfolgsmeldung nach dem Versand. */
export function recipientSummary(email: string, cc: string[]): string {
  const clean = cleanCcList(cc)
  return clean.length ? `${email} (CC: ${clean.join(', ')})` : email
}
