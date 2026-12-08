// Rollen-Matrix der Benutzerverwaltung — Spiegel von agents/routers/admin_users.py
// (ASSIGNABLE_ROLES / EDITABLE_TARGET_ROLES). Verbindlich ist das Backend; hier geht
// es nur darum, dem Benutzer keine Knöpfe zu zeigen, die in einem 403 enden.
//
// Warum ein Admin überhaupt hierher darf: er legt im Büroalltag Mitarbeiter an und
// setzt Passwörter/PINs zurück. Er darf dabei aber niemanden auf seine eigene Ebene
// heben und kein Admin-/Management-Konto anfassen — sonst wäre 'admin' faktisch
// 'management'.


export type UserRole = 'user_light' | 'user' | 'project_manager' | 'admin' | 'management_light' | 'management' | 'superadmin'

/** Rangfolge von unten nach oben (Betreiberentscheid 2026-12-08). Spiegel von
 *  ROLLEN_RANG in agents/routers/admin_users.py. */
export const ALL_ROLES: UserRole[] = ['user_light', 'user', 'project_manager', 'admin', 'management_light', 'management', 'superadmin']

// Wer Benutzer verwalten darf, vergibt Rollen UNTER der eigenen und fasst nur Konten
// darunter an. Management vergibt auch 'management' (Betreiberentscheid 2026-12-06),
// Superadmin alles. Monteur und Projektleiter haben keine Benutzerverwaltung.
const OHNE_VERWALTUNG = new Set(['user_light', 'user', 'project_manager'])

function rollenBis(rolle: string): UserRole[] {
  if (rolle === 'superadmin') return ALL_ROLES
  const rang = ALL_ROLES.indexOf(rolle as UserRole)
  if (rang < 0 || OHNE_VERWALTUNG.has(rolle)) return []
  return ALL_ROLES.slice(0, rolle === 'management' ? rang + 1 : rang)
}

const ASSIGNABLE: Record<string, UserRole[]> = Object.fromEntries(ALL_ROLES.map(r => [r, rollenBis(r)]))
const EDITABLE_TARGETS: Record<string, UserRole[]> = ASSIGNABLE

/** Rollen, die ein Benutzer dieser Rolle vergeben darf (leer = gar keine). */
export function assignableRoles(actingRole: string | null | undefined): UserRole[] {
  return ASSIGNABLE[actingRole ?? ''] ?? []
}

/** Darf ein bestehendes Konto mit dieser Rolle bearbeitet werden? */
export function mayEditTarget(actingRole: string | null | undefined, targetRole: string | null | undefined): boolean {
  if (!targetRole) return false
  return (EDITABLE_TARGETS[actingRole ?? ''] ?? []).includes(targetRole as UserRole)
}

/** Anonymisieren (irreversibel) macht seit 08.12.2026 nur der Betreiber, auf Weisung
 *  des Betriebs — der Betrieb erfasst einen Austritt (docs/specs/mitarbeiter-austritt.md). */
export function mayAnonymize(actingRole: string | null | undefined): boolean {
  return actingRole === 'superadmin'
}

/*
 * Das Beta-Häkchen setzt in der Mandanten-App **niemand mehr**
 * (docs/specs/beta-tester.md §3.6, admin-werkora-ch.md §6.5). Beta gehört ganz
 * zum Betreiber: Er entscheidet, WAS in die Beta geht, und auch WER testet
 * (Betreiberentscheid 2026-09-06). Gesetzt wird das Häkchen seit dem Rückbau
 * (P4) ausschliesslich auf `admin.werkora.ch`, im Tab Testing. Die frühere
 * Prüffunktion `maySetBetaTester` (für jede Rolle `false`) hatte keinen Aufrufer
 * mehr und ist seit 2026-12-06 weg; verbindlich ist `_assert_may_set_beta` in
 * agents/routers/admin_users.py, das auf der Mandanten-Route jede Rolle abweist.
 */
