import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { KontoSperre } from './KontoSperre'
import { entsperreBenutzer, sperreBenutzer } from '../../api/admin/kontoSperre'

vi.mock('../../api/admin/kontoSperre', () => ({ sperreBenutzer: vi.fn(), entsperreBenutzer: vi.fn() }))

const sperre = vi.mocked(sperreBenutzer)
const entsperre = vi.mocked(entsperreBenutzer)

beforeEach(() => vi.clearAllMocks())

function zeige(gesperrt: boolean) {
  const onGeaendert = vi.fn()
  render(<KontoSperre userId="au-7" name="Max Muster" gesperrt={gesperrt} onGeaendert={onGeaendert} />)
  return onGeaendert
}

describe('KontoSperre', () => {
  it('sperrt erst nach der Rückfrage', async () => {
    sperre.mockResolvedValue({ status: 'ok', message: 'Benutzer gesperrt' })
    const user = userEvent.setup()
    const onGeaendert = zeige(false)

    await user.click(screen.getByRole('button', { name: 'Benutzer sperren' }))
    expect(sperre).not.toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: 'Sperren' }))

    expect(sperre).toHaveBeenCalledWith('au-7')
    expect(onGeaendert).toHaveBeenCalledWith(true, 'Benutzer gesperrt')
  })

  it('entsperrt ein gesperrtes Konto', async () => {
    entsperre.mockResolvedValue({ status: 'ok', message: 'Benutzer entsperrt' })
    const onGeaendert = zeige(true)
    await userEvent.setup().click(screen.getByRole('button', { name: 'Benutzer entsperren' }))
    expect(onGeaendert).toHaveBeenCalledWith(false, 'Benutzer entsperrt')
  })

  it('zeigt den Fehler und ändert den Zustand nicht', async () => {
    entsperre.mockRejectedValue(new Error('Die Person ist ausgetreten.'))
    const onGeaendert = zeige(true)
    await userEvent.setup().click(screen.getByRole('button', { name: 'Benutzer entsperren' }))
    expect(await screen.findByText('Die Person ist ausgetreten.')).toBeInTheDocument()
    expect(onGeaendert).not.toHaveBeenCalled()
  })
})
