import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import DashboardScreen from './DashboardScreen'
import type { AdminDashboard } from '../../api/admin'

// Kachel «Datensicherung fällig» (docs/specs/datensicherung-v3.md §5.8, E8): nur, wenn
// der Betrieb selbst einen Rhythmus gewählt hat. Sonst schickt der Server `null`, und die
// Sektion fehlt ganz.

vi.mock('../../api/admin', async () => {
  const echt = await vi.importActual<Record<string, unknown>>('../../api/admin')
  return {
    ...echt,
    getPendingReminderQuotes: vi.fn().mockResolvedValue([]),
    getPendingActionInvoices: vi.fn().mockResolvedValue([]),
    getPendingApprovals: vi.fn().mockResolvedValue([]),
    getOverdueProjects: vi.fn().mockResolvedValue([]),
  }
})

function dashboard(over: Partial<AdminDashboard> = {}): AdminDashboard {
  return {
    pending_corrections: 0, pending_absences: 0, open_invoices: 0, open_sessions: 0,
    draft_quotes: 0, quotes_pending_reminder: 0, invoices_pending_action: 0,
    pending_approvals: 0, projects_overdue: 0, pending_drafts: 0,
    recently_accepted_quotes: 0, recently_rejected_quotes: 0,
    ...over,
  }
}

describe('Kachel «Datensicherung fällig»', () => {
  it('fehlt ohne gewählten Rhythmus', () => {
    render(<DashboardScreen dashboard={dashboard({ datensicherung_faellig: null })} onNav={vi.fn()} />)
    expect(screen.queryByText('Datensicherung fällig')).toBeNull()
  })

  it('führt in den Screen Datensicherung', () => {
    const onNav = vi.fn()
    render(<DashboardScreen dashboard={dashboard({ datensicherung_faellig: 1 })} onNav={onNav} />)
    fireEvent.click(screen.getByText('Datensicherung fällig'))
    expect(onNav).toHaveBeenCalledWith('document-backup')
  })
})
