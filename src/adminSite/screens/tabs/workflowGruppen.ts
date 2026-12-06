import type { FeatureRegistryEntry } from '../../../api/admin'

// Gruppierung und Modul-Hinweis im Workflows-Tab (docs/specs/workflow-bereinigung.md §7).
// Reine Funktionen, damit sie ohne Rendern testbar sind.
//
// Betriebsregeln stehen nach Kategorie wie bisher. Reine Parameter («Einstellungen»)
// und Schalter, die nur der Betreiber setzt, kommen in je einen eigenen Abschnitt am
// Ende — zwischen den Betriebsregeln verstellten sie den Blick auf das, was ein
// Betrieb tatsächlich anders macht.

export const ABSCHNITT_EINSTELLUNGEN = 'Einstellungen'
export const ABSCHNITT_BETREIBER = 'Betreiber-Schalter'

export function gruppiereWorkflows(
  registry: FeatureRegistryEntry[],
  categories: string[],
): [string, FeatureRegistryEntry[]][] {
  const gruppen = new Map<string, FeatureRegistryEntry[]>()
  for (const cat of categories) gruppen.set(cat, [])
  const einstellungen: FeatureRegistryEntry[] = []
  const betreiber: FeatureRegistryEntry[] = []
  for (const entry of registry) {
    if (entry.art === 'einstellung') { einstellungen.push(entry); continue }
    if (entry.art === 'betreiber') { betreiber.push(entry); continue }
    if (!gruppen.has(entry.category)) gruppen.set(entry.category, [])
    gruppen.get(entry.category)!.push(entry)
  }
  gruppen.set(ABSCHNITT_EINSTELLUNGEN, einstellungen)
  gruppen.set(ABSCHNITT_BETREIBER, betreiber)
  return Array.from(gruppen.entries()).filter(([, entries]) => entries.length > 0)
}

/** Das Modul, das dem Eintrag fehlt — `null`, wenn er wirkt (oder der Server die
 *  Module nicht mitliefert: dann lieber kein Hinweis als ein falscher). */
export function fehlendesModul(
  entry: FeatureRegistryEntry,
  enabledModules: string[] | undefined,
): string | null {
  if (!entry.modul || !enabledModules) return null
  return enabledModules.includes(entry.modul) ? null : entry.modul
}
