// @vitest-environment node
import { describe, it, expect } from 'vitest'
import { hasKpiAccess, isAdminRole, isManagementRole, isPersonalScreen, mayManagePersonal, mayManageWages } from './roles'

// Spiegel von agents/routers/_deps.py (ADMIN_ROLES, KPI_ROLES, require_management).

describe('Rollen-Prädikate', () => {
  it.each([
    ['user_light', false, false, false, false],
    ['user', false, false, false, false],
    ['project_manager', true, false, false, false],
    ['admin', true, false, false, true],
    ['management_light', true, false, true, true],
    ['management', true, true, true, true],
    ['superadmin', true, true, true, true],
    [undefined, false, false, false, false],
  ])('%s → Admin %s, Management %s, Kennzahlen %s, Personal %s', (role, admin, mgmt, kpi, personal) => {
    expect(isAdminRole(role)).toBe(admin)
    expect(isManagementRole(role)).toBe(mgmt)
    expect(hasKpiAccess(role)).toBe(kpi)
    expect(mayManagePersonal(role)).toBe(personal)
    // Löhne pflegt jede Admin-Rolle mit Personal-Zugang (WW-85), nie Monteur oder Projektleiter.
    expect(mayManageWages(role)).toBe(personal)
  })

  it('zählt Mitarbeiter, Benutzer und HR zu den Personal-Screens, Projekte nicht', () => {
    for (const s of ['staff', 'users', 'absences', 'corrections', 'hr-reports']) expect(isPersonalScreen(s)).toBe(true)
    for (const s of ['projects', 'quotes', 'invoices', 'project-schedule']) expect(isPersonalScreen(s)).toBe(false)
  })
})
