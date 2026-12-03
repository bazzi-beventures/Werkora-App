import { describe, it, expect, beforeEach, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import ProjectScheduleScreen from './ProjectScheduleScreen'
import {
  listAppointments, createAppointment, updateAppointment,
  loadSchedulingConfig, upsertProject, listScheduleAbsences,
} from '../../api/admin'
import { apiFetch } from '../../api/client'

// WW-119: ein Blocker (wie jeder interne Einsatz) mit mehreren gewählten
// Personen stand nur bei einer — der aus der Zeile, in der man den Zeitraum
// aufgezogen hatte. Sie landete als eigenes Termin-Team am Termin, und das
// überstimmte das Projekt-Team aus den Chips. Interne Einsätze haben keine
// Termin-Teamwahl; ihr Termin erbt das Projekt-Team.

vi.mock('../../api/client', () => ({
  apiFetch: vi.fn(),
  apiBlobFetch: vi.fn(),
  ApiError: class ApiError extends Error {},
}))

vi.mock('../../api/admin', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../api/admin')>()
  return {
    ...actual,
    listAppointments: vi.fn(),
    createAppointment: vi.fn(),
    updateAppointment: vi.fn(),
    loadSchedulingConfig: vi.fn(),
    readCachedSchedulingConfig: vi.fn(() => undefined),
    upsertProject: vi.fn(),
    listScheduleAbsences: vi.fn(),
    resolveScheduleDistances: vi.fn().mockResolvedValue({ distances: [] }),
  }
})

// Der Kalender selbst ist hier nicht Thema: ein Knopf zieht in Annas Zeile
// einen Zeitraum auf, ein zweiter klickt die Blocker-Kachel an.
vi.mock('./ProjectScheduleCalendar', () => ({
  default: ({ onCreateSlot, onSelect }: {
    onCreateSlot: (d: string, s: string, e: string, m: string | null) => void
    onSelect: (entry: { id: string }) => void
  }) => (
    <div>
      <button type="button" onClick={() => onCreateSlot('2026-09-08', '08:00', '10:00', 's1')}>Slot Anna</button>
      <button type="button" onClick={() => onSelect({ id: 'a-alt' })}>Alter Blocker</button>
    </div>
  ),
}))

const STAFF = [
  { id: 's1', name: 'Anna Muster', projektleiter: false },
  { id: 's2', name: 'Ben Beispiel', projektleiter: false },
]

// Altbestand vor dem Fix: Projekt-Team Ben, Termin-Team Anna (aus dem Slot).
const ALT_BLOCKER = {
  id: 'b-alt', project_id_text: null, name: 'Blocker', kind: 'blocker',
  customer_id: null, customer: null, monteur_ids: ['s2'], projektleiter_id: null,
  start_date: '2026-09-07', end_date: '2026-09-07', start_time: '08:00', end_time: '10:00',
}
const ALT_TERMIN = {
  id: 'a-alt', project_id: 'b-alt', start_date: '2026-09-07', end_date: null,
  start_time: '08:00:00', end_time: '10:00:00', kind: 'sonstiges' as const, label: null,
  monteur_ids: ['s1'], series_id: null,
}

function mockLoad() {
  vi.mocked(apiFetch).mockImplementation((path: string) => {
    if (path.startsWith('/pwa/admin/projects/schedule')) return Promise.resolve([ALT_BLOCKER])
    if (path.startsWith('/pwa/admin/staff')) return Promise.resolve(STAFF)
    if (path.startsWith('/pwa/admin/customers')) return Promise.resolve([])
    return Promise.resolve(ALT_BLOCKER)
  })
  vi.mocked(listAppointments).mockResolvedValue([ALT_TERMIN] as never)
  vi.mocked(loadSchedulingConfig).mockResolvedValue({
    fields: {}, colors: {}, views: { month: true, week: true },
    show_distances: false, grey_after: '', grey_until: '', day_capacity_hours: 8,
    blocker_categories: [],
  } as never)
  vi.mocked(upsertProject).mockResolvedValue({ project: { id: 'b-neu' } } as never)
  vi.mocked(createAppointment).mockResolvedValue({ ...ALT_TERMIN, id: 'a-neu' } as never)
  vi.mocked(updateAppointment).mockResolvedValue(ALT_TERMIN as never)
  vi.mocked(listScheduleAbsences).mockResolvedValue([])
}

beforeEach(() => {
  vi.clearAllMocks()
  mockLoad()
})

const chip = (name: string) => screen.getByRole('button', { name: new RegExp(`^${name}`) })

describe('Blocker mit mehreren Personen (WW-119)', () => {
  it('nimmt die Person des aufgezogenen Slots ins Team und speichert den Termin ohne eigenes Team', async () => {
    const user = userEvent.setup()
    render(<ProjectScheduleScreen />)

    await user.click(await screen.findByRole('button', { name: 'Slot Anna' }))
    await user.click(await screen.findByRole('button', { name: '+ Blocker (provisorisch)' }))

    // Anna ist als Chip gewählt — sichtbar und abwählbar —, Ben kommt dazu.
    await waitFor(() => expect(chip('Anna Muster')).toHaveClass('active'))
    await user.click(chip('Ben Beispiel'))
    await user.click(screen.getByRole('button', { name: 'Speichern' }))

    await waitFor(() => expect(createAppointment).toHaveBeenCalledTimes(1))
    expect(vi.mocked(upsertProject).mock.calls[0][0]).toMatchObject({
      kind: 'blocker', monteur_ids: ['s1', 's2'],
    })
    expect(vi.mocked(createAppointment).mock.calls[0][1]).toMatchObject({
      start_date: '2026-09-08', start_time: '08:00', monteur_ids: [],
    })
  })

  it('heilt einen alten Blocker mit Termin-Team beim nächsten Speichern', async () => {
    const user = userEvent.setup()
    render(<ProjectScheduleScreen />)

    await user.click(await screen.findByRole('button', { name: 'Alter Blocker' }))

    // Beide sind im Team: Ben aus dem Projekt, Anna aus dem alten Termin-Team.
    await waitFor(() => expect(chip('Anna Muster')).toHaveClass('active'))
    expect(chip('Ben Beispiel')).toHaveClass('active')
    await user.click(screen.getByRole('button', { name: 'Speichern' }))

    await waitFor(() => expect(updateAppointment).toHaveBeenCalled())
    expect(vi.mocked(upsertProject).mock.calls[0][0]).toMatchObject({ monteur_ids: ['s2', 's1'] })
    const calls = vi.mocked(updateAppointment).mock.calls
    const [id, payload] = calls[calls.length - 1]
    expect(id).toBe('a-alt')
    expect(payload).toMatchObject({ monteur_ids: [] })
  })
})
