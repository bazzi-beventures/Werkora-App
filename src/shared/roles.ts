// Rollen-Prädikate der Oberfläche — Spiegel von agents/routers/_deps.py
// (ADMIN_ROLES, KPI_ROLES, require_management). Verbindlich ist das Backend; hier
// geht es nur darum, keine Einträge zu zeigen, die in einem 403 enden.
//
// `management_light` («Manager light») ist ein Admin, der von den Kennzahlen nur
// «Projekt-Pipeline», «Projekte & Reports» und die Nachkalkulation sieht.

type Role = string | null | undefined

/** «Projektleiter»: Admin-App für Projekte, Offerten, Rechnungen, Planung — ohne
 *  Kennzahlen und ohne Personalthemen. Spiegel von PROJEKTLEITER_ROLLE im Backend. */
export const PROJEKTLEITER_ROLLE = 'project_manager'

/** Zugang zur Admin-App. */
export function isAdminRole(role: Role): boolean {
  return role === 'admin' || role === 'management_light' || role === 'management' || role === 'superadmin'
    || role === PROJEKTLEITER_ROLLE
}

/** Personalthemen: Mitarbeiter bearbeiten, Löhne, Benutzer, Absenzen, Zeitkorrekturen,
 *  HR, Ferien. Jede Admin-Rolle ausser dem Projektleiter.
 *  Spiegel von PERSONAL_ROLES in agents/routers/_guard_sitzung.py. */
export function mayManagePersonal(role: Role): boolean {
  return isAdminRole(role) && role !== PROJEKTLEITER_ROLLE
}

/** Geschäftsleitung (und Superadmin): Stammdaten, volle Kennzahlen. */
export function isManagementRole(role: Role): boolean {
  return role === 'management' || role === 'superadmin'
}

// Admin-Screens der Personalthemen — der Projektleiter sieht sie nicht.
const PERSONAL_SCREENS = new Set<string>([
  'staff', 'staff-roles', 'bulk-clockin', 'absences', 'corrections', 'hr-reports',
  'vacation', 'ferienplanung', 'settings', 'users', 'datenuebergabe',
])

/** Gehört dieser Admin-Screen zu den Personalthemen (`mayManagePersonal`)? */
export function isPersonalScreen(screen: string): boolean {
  return PERSONAL_SCREENS.has(screen)
}

/** Darf Stunden- und Monatslohn sehen und setzen: jede Admin-Rolle mit Personal-Zugang
 *  (seit WW-85). Spiegel von LOHN_ROLLEN in agents/routers/_guard_sitzung.py. */
export function mayManageWages(role: Role): boolean {
  return mayManagePersonal(role)
}

/** Darf das Modul Kennzahlen öffnen (Manager light nur Pipeline/Projekte/Nachkalkulation). */
export function hasKpiAccess(role: Role): boolean {
  return role === 'management_light' || isManagementRole(role)
}

/** Vorgesetzte des Monteurs: Manager light und Manager (docs/specs/fehlt-meldung.md E1).
 *  Spiegel von VORGESETZTE_ROLES in agents/routers/_guard_sitzung.py. */
export function istVorgesetzt(role: Role): boolean {
  return role === 'management_light' || isManagementRole(role)
}

/** Personalordner (WW-106): Manager und Manager light, nicht das Büro (`admin`).
 *  Spiegel von PERSONALORDNER_ROLES in agents/routers/_guard_sitzung.py. */
export function mayOpenPersonalordner(role: Role): boolean {
  return role === 'management_light' || isManagementRole(role)
}
