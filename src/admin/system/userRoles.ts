// Rollen-Matrix der Benutzerverwaltung — Spiegel von agents/routers/admin_users.py
// (ASSIGNABLE_ROLES / EDITABLE_TARGET_ROLES). Verbindlich ist das Backend; hier geht
// es nur darum, dem Benutzer keine Knöpfe zu zeigen, die in einem 403 enden.
//
// Warum ein Admin überhaupt hierher darf: er legt im Büroalltag Mitarbeiter an und
// setzt Passwörter/PINs zurück. Er darf dabei aber niemanden auf seine eigene Ebene
// heben und kein Admin-/Management-Konto anfassen — sonst wäre 'admin' faktisch
// 'management'.

import { isManagementRole } from '../../shared/roles'

export type UserRole = 'user_light' | 'user' | 'admin' | 'management_light' | 'management' | 'superadmin'

export const ALL_ROLES: UserRole[] = ['user_light', 'user', 'admin', 'management_light', 'management', 'superadmin']

// 'management_light' (Manager light) vergeben nur Management und Superadmin; in
// der Benutzerverwaltung selbst darf er so viel wie ein Admin. Management vergibt
// auch 'management' (Betreiberentscheid 2026-12-06), 'superadmin' nie.
const ASSIGNABLE: Record<string, UserRole[]> = {
  superadmin: ALL_ROLES,
  management: ['user_light', 'user', 'admin', 'management_light', 'management'],
  management_light: ['user_light', 'user'],
  admin: ['user_light', 'user'],
}

const EDITABLE_TARGETS: Record<string, UserRole[]> = {
  superadmin: ALL_ROLES,
  // Management verwaltet sich untereinander und darf 'management' auch vergeben.
  management: ['user_light', 'user', 'admin', 'management_light', 'management'],
  management_light: ['user_light', 'user'],
  admin: ['user_light', 'user'],
}

/** Rollen, die ein Benutzer dieser Rolle vergeben darf (leer = gar keine). */
export function assignableRoles(actingRole: string | null | undefined): UserRole[] {
  return ASSIGNABLE[actingRole ?? ''] ?? []
}

/** Darf ein bestehendes Konto mit dieser Rolle bearbeitet werden? */
export function mayEditTarget(actingRole: string | null | undefined, targetRole: string | null | undefined): boolean {
  if (!targetRole) return false
  return (EDITABLE_TARGETS[actingRole ?? ''] ?? []).includes(targetRole as UserRole)
}

/** Anonymisieren (DSGVO, irreversibel) bleibt Management/Superadmin vorbehalten. */
export function mayAnonymize(actingRole: string | null | undefined): boolean {
  return isManagementRole(actingRole)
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
