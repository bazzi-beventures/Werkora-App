import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { entferneGeraet, listGeraete, type Geraet } from '../../api/admin/geraete'
import { ApiError } from '../../api/client'
import { GeraeteListe } from './GeraeteListe'

vi.mock('../../api/admin/geraete', () => ({ listGeraete: vi.fn(), entferneGeraet: vi.fn() }))
const liste = vi.mocked(listGeraete)
const entferne = vi.mocked(entferneGeraet)

const geraet = (extra: Partial<Geraet> = {}): Geraet => ({
  id: 'p-1', art: 'passkey', name: 'iPhone', seit: '2026-12-01', zuletzt: '2026-12-22', dieses_geraet: false, ...extra,
})

beforeEach(() => vi.clearAllMocks())

describe('GeraeteListe', () => {
  it('meldet erst nach der Rückfrage ab und lädt neu', async () => {
    liste.mockResolvedValueOnce([geraet()]).mockResolvedValue([])
    entferne.mockResolvedValue({ status: 'ok', message: 'iPhone abgemeldet.' })
    const onEntfernt = vi.fn()
    const user = userEvent.setup()
    render(<GeraeteListe userId="au-7" onEntfernt={onEntfernt} />)

    expect(await screen.findByText(/eingerichtet 01.12.2026, zuletzt 22.12.2026/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'iPhone abmelden' }))
    expect(entferne).not.toHaveBeenCalled()
    const dialog = screen.getByText('iPhone abmelden?').closest<HTMLElement>('[role="dialog"]') ?? document.body
    await user.click(within(dialog).getByRole('button', { name: 'Abmelden' }))

    expect(entferne).toHaveBeenCalledWith('au-7', 'p-1')
    expect(onEntfernt).toHaveBeenCalledWith('iPhone abgemeldet.')
    expect(await screen.findByText('Auf keinem Gerät angemeldet.')).toBeInTheDocument()
  })

  it('das eigene Gerät hat keinen Knopf', async () => {
    liste.mockResolvedValue([geraet({ dieses_geraet: true })])
    render(<GeraeteListe userId="au-7" onEntfernt={vi.fn()} />)
    expect(await screen.findByText('Dieses Gerät')).toBeInTheDocument()
    expect(screen.queryByRole('button')).toBeNull()
  })

  it('zeigt nichts bei Konten, die man nicht verwalten darf', async () => {
    liste.mockRejectedValue(new ApiError(403, 'user_not_editable'))
    const { container } = render(<GeraeteListe userId="au-7" onEntfernt={vi.fn()} />)
    await waitFor(() => expect(container).toBeEmptyDOMElement())
  })

  it('sagt, wenn das Laden scheitert', async () => {
    liste.mockRejectedValue(new ApiError(503, 'weg'))
    render(<GeraeteListe userId="au-7" onEntfernt={vi.fn()} />)
    expect(await screen.findByText('Die Geräte liessen sich nicht laden.')).toBeInTheDocument()
  })
})
