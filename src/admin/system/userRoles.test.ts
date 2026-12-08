// @vitest-environment node
import { describe, it, expect } from 'vitest'
import { assignableRoles, mayAnonymize, mayEditTarget } from './userRoles'

// Muss zur Backend-Matrix in agents/routers/admin_users.py passen — laufen die
// beiden auseinander, zeigt die Oberfläche Knöpfe, die in einem 403 enden.

describe('assignableRoles', () => {
  it('lässt das Büro Monteure und Projektleiter anlegen, aber keine Admins', () => {
    expect(assignableRoles('admin')).toEqual(['user_light', 'user', 'project_manager'])
  })

  it('lässt Management bis zur eigenen Rolle vergeben, nie Superadmin', () => {
    expect(assignableRoles('management')).toEqual(['user_light', 'user', 'project_manager', 'admin', 'management_light', 'management'])
    expect(assignableRoles('management')).not.toContain('superadmin')
  })

  it('Manager light vergibt alles unter sich, nicht die eigene Rolle', () => {
    expect(assignableRoles('management_light')).toEqual(['user_light', 'user', 'project_manager', 'admin'])
    expect(mayEditTarget('management_light', 'management_light')).toBe(false)
    expect(mayEditTarget('management_light', 'admin')).toBe(true)
    expect(mayEditTarget('admin', 'management_light')).toBe(false)
    expect(mayEditTarget('management', 'management_light')).toBe(true)
  })

  it('Projektleiter vergibt nichts (keine Benutzerverwaltung)', () => {
    expect(assignableRoles('project_manager')).toEqual([])
    expect(mayEditTarget('project_manager', 'user')).toBe(false)
  })

  it('gibt für unbekannte/fehlende Rollen nichts frei', () => {
    expect(assignableRoles('user')).toEqual([])
    expect(assignableRoles(null)).toEqual([])
  })
})

describe('mayEditTarget', () => {
  it('erlaubt dem Admin nur Mitarbeiter-Konten', () => {
    expect(mayEditTarget('admin', 'user')).toBe(true)
    expect(mayEditTarget('admin', 'user_light')).toBe(true)
    expect(mayEditTarget('admin', 'admin')).toBe(false)
    expect(mayEditTarget('admin', 'management')).toBe(false)
  })

  it('lässt Management sich untereinander verwalten, aber keine Superadmins', () => {
    expect(mayEditTarget('management', 'management')).toBe(true)
    expect(mayEditTarget('management', 'superadmin')).toBe(false)
  })

  it('behandelt eine fehlende Ziel-Rolle als nicht bearbeitbar', () => {
    expect(mayEditTarget('superadmin', null)).toBe(false)
  })
})

describe('mayAnonymize', () => {
  it('bleibt dem Betreiber vorbehalten (Betrieb erfasst einen Austritt)', () => {
    expect(mayAnonymize('management')).toBe(false)
    expect(mayAnonymize('superadmin')).toBe(true)
    expect(mayAnonymize('admin')).toBe(false)
  })
})

