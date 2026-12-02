// Mitarbeiter mit Reiter «Skill-Matrix» (bis 2026-12 ein eigener Punkt unter Stammdaten).
import { describe, it, expect, beforeEach, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import StaffScreen from './StaffScreen'
import { apiFetch } from '../../api/client'

vi.mock('../../api/client', () => ({
  apiFetch: vi.fn(),
  apiBlobFetch: vi.fn(),
  apiFormFetch: vi.fn(),
  apiUrl: (p: string) => p,
  ApiError: class ApiError extends Error {},
}))

const mockFetch = vi.mocked(apiFetch)

const MATRIX = {
  skills: [], staff: [{ id: 's1', name: 'Peter Muster', funktion: 'Monteur' }], cells: [], heute: '2026-12-02',
}

describe('Mitarbeiter-Reiter', () => {
  beforeEach(() => {
    mockFetch.mockReset()
    mockFetch.mockImplementation(async (path: string) =>
      (path.includes('skill-matrix') ? MATRIX : [{ id: 's1', name: 'Peter Muster' }]) as never)
  })

  it('ohne Management gibt es keinen Reiter', async () => {
    render(<StaffScreen actingRole="admin" />)
    expect(await screen.findByText('Peter Muster')).toBeTruthy()
    expect(screen.queryByRole('tab', { name: 'Skill-Matrix' })).toBeNull()
  })

  it('der Reiter meldet den Wechsel nach oben', async () => {
    const onTab = vi.fn()
    render(<StaffScreen actingRole="management" skillMatrix tab="liste" onTab={onTab} />)
    await userEvent.click(screen.getByRole('tab', { name: 'Skill-Matrix' }))
    expect(onTab).toHaveBeenCalledWith('skills')
  })

  it('auf dem Reiter Skill-Matrix steht die Matrix statt der Liste', async () => {
    render(<StaffScreen actingRole="management" skillMatrix tab="skills" onTab={() => {}} />)
    expect(await screen.findByText('Wer kann was — Lieferanten und Tätigkeiten.', { exact: false })).toBeTruthy()
    expect(screen.getByRole('tab', { name: 'Skill-Matrix' }).getAttribute('aria-selected')).toBe('true')
    expect(screen.queryByPlaceholderText('Name, Funktion oder E-Mail suchen…')).toBeNull()
  })
})
