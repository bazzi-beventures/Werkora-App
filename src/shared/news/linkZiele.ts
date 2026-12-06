/**
 * Ziele von «Zeig mir das» auf der Seite «Werkora News» (docs/specs/werkora-news.md §6).
 *
 * Ein `link` am Newsletter-Item ist entweder ein Admin-Screen (`AdminScreen`) oder
 * `pwa:<screen>` für die Mitarbeiter-App. Die PWA-Ziele stehen hier, weil die App
 * ihre Screens nicht als Typ exportiert; `tests/unit/test_werkora_news.py` liest
 * diese Liste und prüft jeden `link` im Redaktionsplan dagegen.
 */
export const PWA_ZIELE = ['projekte', 'arbeitszeit', 'absenzen', 'ferienantraege', 'offerten', 'lieferschein', 'bericht', 'roadmap'] as const

export type PwaZiel = typeof PWA_ZIELE[number]

export type NewsZiel = { app: 'admin'; screen: string } | { app: 'pwa'; screen: PwaZiel }

/** Liest einen `link`; `null` = kein Knopf (leer oder unbekannt für diese App). */
export function leseZiel(link: string, app: 'admin' | 'pwa', adminScreens: ReadonlySet<string>): NewsZiel | null {
  if (!link) return null
  if (link.startsWith('pwa:')) {
    const screen = link.slice(4)
    return app === 'pwa' && (PWA_ZIELE as readonly string[]).includes(screen) ? { app: 'pwa', screen: screen as PwaZiel } : null
  }
  return app === 'admin' && adminScreens.has(link) ? { app: 'admin', screen: link } : null
}
