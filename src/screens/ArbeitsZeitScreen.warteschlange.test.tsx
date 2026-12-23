import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import ArbeitsZeitScreen from './ArbeitsZeitScreen'
import { zeitAction, type ChatResponse } from '../api/chat'
import { _zuruecksetzen, merkeKonto } from '../api/sitzungsKonto'
import { testNutzer } from '../test/nutzer'

// Geteiltes Tablet (docs/specs/sicherheits-audit-2026-11.md §2.4): bis Storage v26
// buchte die nächste Anmeldung die wartenden Stempel des Vorgängers als eigene.

vi.mock('../api/chat', () => ({
  zeitAction: vi.fn(), submitCorrectionRequest: vi.fn(), getCorrectionStatus: vi.fn(), getZeitTag: vi.fn(),
  getZeitStatus: vi.fn(() => Promise.reject(new Error('offline'))),
}))

const KEY = 'zeit_offline_queue:anna'
const WARTEND = JSON.stringify([
  { action: 'clock_in', recorded_at: '2026-12-22T06:02:00Z' },
  { action: 'clock_out', recorded_at: '2026-12-22T15:30:00Z' },
])

const zeige = (userId: string) => render(
  <ArbeitsZeitScreen
    user={testNutzer({ authorized_user_id: userId })} displayName="Test" role="user"
    onNavHome={() => {}} onNavProjekte={() => {}} onNavProfile={() => {}}
    onLoggedOut={() => {}} onOpenBericht={() => {}} onNavAbsenzen={() => {}}
  />,
)

beforeEach(() => {
  localStorage.clear()
  _zuruecksetzen()
  vi.mocked(zeitAction).mockReset().mockResolvedValue({ reply: 'ok', action_taken: 'clock_in', outcome: 'applied' } as ChatResponse)
  localStorage.setItem(KEY, WARTEND)
})

describe('ArbeitsZeitScreen — Stempel-Schlange je Konto', () => {
  it('sendet und zeigt fremde Stempel nicht', async () => {
    zeige('beat')
    await new Promise(r => setTimeout(r, 0))
    expect(zeitAction).not.toHaveBeenCalled()
    expect(screen.queryByText(/offline/i)).toBeNull()
    expect(localStorage.getItem(KEY)).toBe(WARTEND)
  })

  it('sendet sie, sobald das eigene Konto wieder da ist', async () => {
    zeige('anna')
    await waitFor(() => expect(zeitAction).toHaveBeenCalledTimes(2))
    await waitFor(() => expect(localStorage.getItem(KEY)).toBeNull())
  })

  it('hält mitten im Abgleich an, wenn sich jemand anderes anmeldet', async () => {
    vi.mocked(zeitAction).mockImplementationOnce(async () => {
      merkeKonto('beat', true)
      return { reply: 'ok', action_taken: 'clock_in', outcome: 'applied' } as ChatResponse
    })
    zeige('anna')
    await waitFor(() => expect(JSON.parse(localStorage.getItem(KEY)!)).toHaveLength(1))
    expect(zeitAction).toHaveBeenCalledTimes(1)
    expect(JSON.parse(localStorage.getItem(KEY)!)[0].action).toBe('clock_out')
  })
})
