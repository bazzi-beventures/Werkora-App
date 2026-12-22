/**
 * Austritt erfassen statt anonymisieren (docs/specs/mitarbeiter-austritt.md §3.2).
 * Der Dialog schickt den letzten Arbeitstag und zeigt die Meldung des Servers
 * (z.B. «noch eingestempelt») statt still zu scheitern.
 */
import { describe, it, expect, beforeEach, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AustrittDialog } from './AustrittDialog'
import { erfasseAustritt } from '../../api/admin/austritt'

vi.mock('../../api/admin/austritt', () => ({ erfasseAustritt: vi.fn() }))
const mockErfasse = vi.mocked(erfasseAustritt)

beforeEach(() => vi.clearAllMocks())

describe('AustrittDialog', () => {
  it('erfasst den Austritt mit dem gewählten Tag', async () => {
    mockErfasse.mockResolvedValue({ status: 'ok' })
    const onDone = vi.fn()
    render(<AustrittDialog person={{ id: 's-1', name: 'Hans Muster' }} onClose={vi.fn()} onDone={onDone} />)
    expect(screen.getByText(/Daten|Unterlagen bleiben erhalten/)).toBeTruthy()
    const feld = screen.getByLabelText('Letzter Arbeitstag') as HTMLInputElement
    await userEvent.clear(feld)
    await userEvent.type(feld, '2026-11-30')
    await userEvent.click(screen.getByRole('button', { name: 'Austritt erfassen' }))
    expect(mockErfasse).toHaveBeenCalledWith('s-1', '2026-11-30')
    expect(onDone).toHaveBeenCalled()
  })

  it('zeigt die Meldung des Servers', async () => {
    mockErfasse.mockRejectedValue(new Error('Die Person ist noch eingestempelt.'))
    const onDone = vi.fn()
    render(<AustrittDialog person={{ id: 's-1', name: 'Hans Muster' }} onClose={vi.fn()} onDone={onDone} />)
    await userEvent.click(screen.getByRole('button', { name: 'Austritt erfassen' }))
    expect((await screen.findByRole('alert')).textContent).toContain('noch eingestempelt')
    expect(onDone).not.toHaveBeenCalled()
  })

  it('schliesst über das Kreuz in der Kopfzeile, ohne etwas zu erfassen', async () => {
    const onClose = vi.fn()
    render(<AustrittDialog person={{ id: 's-1', name: 'Hans Muster' }} onClose={onClose} onDone={vi.fn()} />)
    await userEvent.click(screen.getByRole('button', { name: 'Schliessen' }))
    expect(onClose).toHaveBeenCalled()
    expect(mockErfasse).not.toHaveBeenCalled()
  })
})
