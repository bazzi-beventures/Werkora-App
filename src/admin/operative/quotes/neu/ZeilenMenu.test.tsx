import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ZeilenMenu } from './Bausteine'

// WW-123: Entfernen ist der häufigste Griff an einer Position — er steht direkt
// als ✕ an der Zeile statt im «⋯»-Menü (vorher zwei Klicks).

describe('ZeilenMenu', () => {
  it('entfernt mit einem Klick, ohne das Menü zu öffnen', async () => {
    const onRemove = vi.fn()
    render(<ZeilenMenu aktionen={[
      { label: 'Nach oben', onClick: vi.fn() },
      { label: 'Entfernen', gefahr: true, onClick: onRemove },
    ]} />)

    await userEvent.click(screen.getByRole('button', { name: 'Position entfernen' }))

    expect(onRemove).toHaveBeenCalledTimes(1)
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
  })

  it('führt im Menü nur noch die übrigen Aktionen', async () => {
    render(<ZeilenMenu aktionen={[
      { label: 'Nach oben', onClick: vi.fn() },
      { label: 'Entfernen', gefahr: true, onClick: vi.fn() },
    ]} />)

    await userEvent.click(screen.getByRole('button', { name: 'Aktionen zur Position' }))

    expect(screen.getByRole('menuitem', { name: 'Nach oben' })).toBeInTheDocument()
    expect(screen.queryByRole('menuitem', { name: 'Entfernen' })).not.toBeInTheDocument()
  })

  it('zeigt kein leeres «⋯», wenn Entfernen die einzige Aktion ist', () => {
    render(<ZeilenMenu aktionen={[{ label: 'Entfernen', gefahr: true, onClick: vi.fn() }]} />)

    expect(screen.queryByRole('button', { name: 'Aktionen zur Position' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Position entfernen' })).toBeInTheDocument()
  })
})
