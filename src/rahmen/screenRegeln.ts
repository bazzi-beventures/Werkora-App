// Welche Maske ein Konto sehen darf — die reinen Regeln der App-Hülle, aus
// App.tsx gezogen (Charge U Punkt 3, tech-schulden-2026-12.md §6), damit sie
// ohne gerenderte App testbar sind. Der Server prüft jede Route ohnehin selbst;
// hier geht es darum, dass niemand auf einer Maske landet, deren Aufrufe er mit
// 403 abweist.
import type { UserInfo } from '../api/auth'
import { hasModule, isFeatureEnabled, rapportFormularOffen } from '../api/modules'
import { brauchtBetreiberBestaetigung } from '../auth/betreiberBestaetigung'
import { meinFahrzeugMoeglich } from '../indirectMaterials/useMeinFahrzeug'
import { isAdminRole } from '../shared/roles'
import type { Screen } from '../App'

/** Kachel «Ferienanträge»: nur für ein Konto OHNE Admin-Rolle, das Anträge
 *  entscheiden darf (Recht `absence_approve`, docs/specs/ferien-freigabe-recht.md
 *  §3.3). Admins geben in der Admin-App frei. Den Entscheid rechnet der Server
 *  (`/pwa/me.absence_approver`). */
export function showFerienantraege(u: UserInfo): boolean {
  return !!u.absence_approver && !isAdminRole(u.role) && hasModule(u, 'hr')
}

/** Startseite nach Login bzw. nach der Datenschutz-Zustimmung: Admin-Rollen
 *  landen im Admin-Dashboard, alle anderen in der Mitarbeiter-App. */
export function startScreen(u: UserInfo): Screen {
  return isAdminRole(u.role) ? 'admin' : 'home'
}

export function nextScreenAfterLogin(u: UserInfo): Screen {
  if (u.consent_required) return 'consent'
  return startScreen(u)
}

const hatKi = (u: UserInfo) => !!u.enabled_modules?.includes('ai')

/**
 * Die Modul-Wächter vor den Masken: `true` heisst «diese Maske nicht, zurück auf
 * die Hauptmaske» — ohne Verlaufseintrag, sonst führte Zurück in eine Schleife.
 *
 * Gilt nur, wo App.tsx überhaupt eine Mitarbeiter-Maske zeigt: nicht auf PIN und
 * Login, nicht ohne Konto und nicht, solange ein Betreiber-Konto die MFA-Bestätigung
 * schuldet (dann steht dort der Hinweis, egal welche Maske gewählt war). Das
 * Offline-Formular ohne Projekt ist kein Wächter-Fall — dort bleibt die Fläche leer
 * wie vorher.
 */
export function zurueckAufHome(
  screen: Screen,
  user: UserInfo | null,
  offlineRapportProject: unknown,
): boolean {
  if (screen === 'pin' || screen === 'login' || !user) return false
  if (brauchtBetreiberBestaetigung(user)) return false
  const light = user.role === 'user_light'
  switch (screen) {
    case 'lieferschein': return !hasModule(user, 'lieferschein_erfassung')
    case 'fehltMeldung': return !hasModule(user, 'fehlt_meldung')
    case 'ferienantraege': return !showFerienantraege(user)
    // Modul (beta-bewusst aus /pwa/me) und Rolle wie am Server (Spec §10.1, O2).
    case 'roadmap': return !hasModule(user, 'feature_requests') || light
    // Werkora News (docs/specs/werkora-news.md §7): Modul `newsletter` wie am Server.
    case 'news': return !hasModule(user, 'newsletter')
    case 'rapport': return light || !hatKi(user)
    // Dieselben Gates wie der Chat-Rapport, plus das Feature-Flag. Ohne eines davon
    // zurück auf die Hauptmaske statt in ein Formular, dessen Upload der Server
    // mit 403 abweist.
    case 'rapportOffline':
      return !!offlineRapportProject && (light || !hatKi(user) || !rapportFormularOffen(user))
    case 'arbeitszeit': return !user.enabled_modules?.includes('timekeeping')
    case 'absenzen': return !user.enabled_modules?.includes('hr')
    case 'projekte': return light
    case 'offerten': return light || !user.enabled_modules?.includes('quotes')
    case 'projektEntwurf': return light
    case 'bericht': return !user.enabled_modules?.includes('hr')
    // Betriebsmaterial (docs/specs/indirect-materials.md §8): Lager + Beta-Flag, nicht user_light.
    case 'meinFahrzeug': return !meinFahrzeugMoeglich(user)
    default: return false
  }
}

export interface HilfeBlase {
  showHelp: boolean
  showSupport: boolean
  showWiki: boolean
  showWishes: boolean
}

/**
 * Schwebende Hilfe-Blase: auf allen authentifizierten Mitarbeiter-Screens, aber nicht
 * auf Auth-Screens und nicht im Admin-Bereich (AdminApp rendert eine eigene Blase).
 * Auch NICHT auf dem Rapport-Screen: der hat unten statt der Nav-Leiste eine eigene
 * Chat-Eingabeleiste — der FAB (bottom: 72px, für die ~56px-Nav-Leiste gedacht) läge
 * sonst über dem Senden-Button. Und eine zweite Hilfe-Chat-Blase über dem Rapport-Bot
 * wäre ohnehin doppelt.
 *
 * Modul 'help_bot' = Master-Schalter; Feature-Flag 'help_bot_pwa' = unabhängiger
 * Schalter für die Mitarbeiter-App (Default an). Für den Support-Knopf gilt
 * dasselbe Muster mit 'support'/'support_pwa' — bewusst OHNE Abhängigkeit vom
 * Hilfe-Bot (Spec docs/specs/support-ticket.md §6.1): ein Mandant ohne KI-Hilfe
 * soll trotzdem Probleme melden können.
 */
export function hilfeBlase(user: UserInfo | null, screen: Screen): HilfeBlase {
  const onBubbleScreen =
    !!user && !['loading', 'login', 'pin', 'consent', 'admin', 'rapport'].includes(screen)
  return {
    showHelp: onBubbleScreen && hasModule(user, 'help_bot') && isFeatureEnabled(user, 'help_bot_pwa'),
    showSupport: onBubbleScreen && hasModule(user, 'support') && isFeatureEnabled(user, 'support_pwa'),
    // Lieferanten-Wiki: nur das Modul, kein zusätzliches Feature-Flag — der Reiter
    // gehört von Haus aus dem Monteur, nicht dem Admin (Spec docs/specs/lieferanten-wiki.md).
    showWiki: onBubbleScreen && hasModule(user, 'supplier_wiki'),
    // Wünsche & Roadmap (docs/specs/feature-anfragen.md §5.1): nur das Modul —
    // user_light nicht (O2), wie am Server.
    showWishes: onBubbleScreen && hasModule(user, 'feature_requests') && user?.role !== 'user_light',
  }
}
