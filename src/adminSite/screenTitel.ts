import { type AdminSiteScreen } from './useAdminSiteNav'

// Titel je Screen der Betreiber-Seite (AdminSiteShell.tsx).

export const SCREEN_TITEL: Record<AdminSiteScreen, string> = {
  uebersicht: 'Übersicht',
  'service-status': 'Service-Status',
  fehler: 'Error-Logs',
  support: 'Support',
  'feature-anfragen': 'Feature-Anfragen',
  datenuebergaben: 'Datenübergaben',
  'push-test': 'Push-Test',
  newsletter: 'Newsletter',
  rueckmeldung: 'Kunden-Rückmeldung',
  konfiguration: 'Konfiguration',
  konten: 'Konten',
  'llm-kosten': 'LLM-Kosten',
  nutzung: 'Nutzung',
  material: 'Materialdatenbereinigung',
  bonus: 'Werkora Bonus',
  rechnungen: 'Rechnungen',
  // Die Mandanten-App nennt denselben Screen «Zahlungsabgleich»
  // (AdminSidebar.tsx). §8.3 der Spec schrieb «Zahlungseingang»; hier gilt der
  // Name aus dem Produkt, damit ein Screen nicht zwei Namen trägt.
  zahlungsabgleich: 'Zahlungsabgleich',
  kunden: 'Kundenstamm',
}
