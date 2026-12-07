// Summen der Rapport-Bot-Übersicht (RapportBotPanel.tsx) — rein.

/** Summe aller `abgewiesen:<grund>` — die Gründe einzeln stehen im Lese-Feed. */
export function abgewiesen(summen: Record<string, number>): number {
  return Object.entries(summen)
    .filter(([k]) => k.startsWith('abgewiesen:'))
    .reduce((s, [, n]) => s + n, 0)
}
