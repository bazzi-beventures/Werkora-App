import type { AdminScreen } from './useAdminNav'

/**
 * Anzeigenamen der Admin-Screens. Eigenes Modul statt Konstante in AdminApp:
 * der Support-Eingang der Betreiber-Seite übersetzt damit die `route` einer
 * Meldung in einen lesbaren Namen und soll dafür nicht die ganze Admin-App
 * importieren.
 */
export const SCREEN_TITLES: Record<AdminScreen, string> = {
  'dashboard': 'Dashboard',
  'tasks': 'Aufgaben',
  'my-time': 'Meine Zeiterfassung',
  'staff': 'Mitarbeiter',
  'bulk-clockin': 'Massen-Einstempeln',
  'absences': 'Absenzen',
  'corrections': 'Zeitkorrekturen',
  'hr-reports': 'HR-Berichte',
  'vacation': 'Ferien',
  'ferienplanung': 'Ferienplanung',
  'projects': 'Projekte',
  'project-drafts': 'Projekt-Entwürfe',
  'project-schedule': 'Einsatzplanung',
  'customers': 'Kundenstamm',
  'quotes': 'Offerten',
  'invoices': 'Rechnungen',
  'hagelschaden': 'Hagelschaden',
  'delivery-notes': 'Lieferschein-Eingang',
  'eingang': 'Eingang',
  'assistent': 'KI-Assistent',
  'kreditoren': 'Lieferantenrechnungen',
  'aftersales': 'After Sales',
  'indirect-materials': 'Betriebsmaterial',
  'payment-reconciliation': 'Zahlungsabgleich',
  'suppliers': 'Lieferanten',
  'supplier-wiki': 'Lieferanten-Wiki',
  'roadmap': 'Wünsche & Roadmap',
  'news': 'Werkora News',
  'staff-roles': 'Mitarbeiter · Skill-Matrix',
  'materials': 'Material / Lager',
  'pricing-rules': 'Preisregeln',
  'quote-templates': 'Vorlagen',
  'users': 'Benutzerverwaltung',
  'kpis': 'Kennzahlen',
  'document-backup': 'Datensicherung',
  'settings': 'Einstellungen',
  'microsoft': 'Microsoft 365',
  'datenuebergabe': 'Daten an Werkora',
  'profile': 'Mein Profil',
}

/** Titel des Bereichs der Lieferantenrechnungen mit dem Buchhaltungsassistenten
 *  (Modul `beleg_assistent`): dort landen auch Quittungen, Tank- und Kassenbelege,
 *  also heisst er «Buchhaltung». Die Schlüssel `kreditoren`/`beleg_assistent` bleiben
 *  (Spec buchhaltungs-chat-bexio.md §16). */
export const BUCHHALTUNG_TITEL = 'Buchhaltung'

export function screenTitel(screen: AdminScreen, enabledModules: readonly string[] | null | undefined): string {
  if (screen === 'kreditoren' && enabledModules?.includes('beleg_assistent')) return BUCHHALTUNG_TITEL
  return SCREEN_TITLES[screen]
}

