import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import TaskBoardScreen from './TaskBoardScreen'
import { apiFetch } from '../../api/client'
import type { BoardTask, TaskBoardResponse } from '../../api/admin'

// Von jeder Aufgabe mit Projekt führt ein Klick direkt ins Projekt — auf der
// Karte und im Detail-Panel, ohne Umweg über «Öffnen».

vi.mock('../../api/client', () => ({
  apiFetch: vi.fn(),
  ApiError: class ApiError extends Error {},
}))

const mockFetch = vi.mocked(apiFetch)

function task(over: Partial<BoardTask> = {}): BoardTask {
  return {
    id: 't1', source: 'auto', task_type: 'invoice_missing', title: 'Rechnung erstellen: Wittwer Henggart',
    description: null, project_id: 'proj-1', project_name: 'Wittwer Henggart', ref_kind: 'invoice',
    ref_id: null, status: 'offen', sort_order: 0, assignee_staff_id: 'staff-1',
    assignee_locked: false, due_date: null, created_by_name: null,
    done_at: null, done_by_name: null, auto_done: false, created_at: '2026-10-10T00:00:00Z',
    ...over,
  }
}

function board(tasks: BoardTask[]): TaskBoardResponse {
  return {
    tasks,
    columns: ['offen', 'in_arbeit', 'wartet', 'erledigt'],
    fields: [{ key: 'projekte', label: 'Projekte' }, { key: 'finanzen', label: 'Finanzen' }],
    task_types: {
      invoice_missing: { label: 'Rechnung erstellen', field: 'finanzen', prozessgebunden: true },
      project_overdue: { label: 'Projekt überfällig', field: 'projekte', prozessgebunden: false },
    },
    me_staff_id: 'staff-1',
    can_filter_all: true,
    assignee: 'me',
    projektleiter: [{ id: 'staff-1', name: 'Franco Schäfler', kuerzel: 'FS' }],
    staff: [{ id: 'staff-1', name: 'Franco Schäfler', kuerzel: 'FS' }],
  }
}

function mount(tasks: BoardTask[]) {
  mockFetch.mockImplementation(async (path: string) => {
    if (path.startsWith('/pwa/admin/tasks?')) return board(tasks)
    throw new Error(`unerwarteter Aufruf ${path}`)
  })
  const onNav = vi.fn()
  render(<TaskBoardScreen onNav={onNav} />)
  return onNav
}

describe('TaskBoardScreen — Sprung ins Projekt', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    sessionStorage.clear()
  })

  it('Projektname auf der Karte öffnet das Projekt direkt', async () => {
    const onNav = mount([task()])
    fireEvent.click(await screen.findByRole('button', { name: /Wittwer Henggart ↗/ }))
    expect(onNav).toHaveBeenCalledWith('projects', 'proj-1')
    expect(screen.queryByText('Speichern')).toBeNull()
  })

  it('Projekt-Karte hat einen eigenen Knopf ins Projekt', async () => {
    const onNav = mount([task({ id: 't2', task_type: 'project_overdue', ref_kind: 'project', title: 'Projekt überfällig: Torti' })])
    fireEvent.click(await screen.findByRole('button', { name: 'Projekt öffnen' }))
    expect(onNav).toHaveBeenCalledWith('projects', 'proj-1')
  })

  it('im Detail-Panel ist der Projektname ein Link', async () => {
    const onNav = mount([task({ ref_kind: 'project' })])
    fireEvent.click(await screen.findByText('Wittwer Henggart'))
    const row = (await screen.findByText(/^Projekt:/)).closest('.tb-detail-row') as HTMLElement
    fireEvent.click(row.querySelector('button')!)
    expect(onNav).toHaveBeenCalledWith('projects', 'proj-1')
  })
})
