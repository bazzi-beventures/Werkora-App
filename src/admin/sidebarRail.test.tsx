/**
 * Schmale Seitenleiste am Tablet (sidebarRail.css): der Menü-Knopf klappt sie mit
 * Beschriftung auf, ein Eintrag, der Schleier oder Esc klappt sie wieder zu.
 * Ob die Leiste schmal ist, entscheidet CSS (≤1024 px) — hier geht es um den Zustand.
 */
import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import AdminSidebar from './AdminSidebar'

const basis = {
  screen: 'dashboard' as const, onLoggedOut: () => {}, onSwitchToUser: () => {},
  displayName: 'Petra Büro', role: 'admin', tenantName: 'Muster AG', enabledModules: ['scheduling'],
}
const leiste = () => document.querySelector('.admin-sidebar')!

describe('Schmale Seitenleiste aufklappen', () => {
  it('Menü-Knopf klappt auf, ein Eintrag navigiert und klappt zu', async () => {
    const onNav = vi.fn()
    render(<AdminSidebar {...basis} onNav={onNav} />)
    expect(leiste()).not.toHaveClass('admin-sidebar--offen')

    await userEvent.click(screen.getByRole('button', { name: 'Menü öffnen' }))
    expect(leiste()).toHaveClass('admin-sidebar--offen')

    await userEvent.click(screen.getByTitle('Einsatzplanung'))
    expect(onNav).toHaveBeenCalledWith('project-schedule')
    expect(leiste()).not.toHaveClass('admin-sidebar--offen')
  })

  it('Schleier und Esc klappen zu', async () => {
    render(<AdminSidebar {...basis} onNav={() => {}} />)
    await userEvent.click(screen.getByRole('button', { name: 'Menü öffnen' }))
    await userEvent.click(document.querySelector('.admin-sidebar-schleier')!)
    expect(leiste()).not.toHaveClass('admin-sidebar--offen')

    await userEvent.click(screen.getByRole('button', { name: 'Menü öffnen' }))
    await userEvent.keyboard('{Escape}')
    expect(leiste()).not.toHaveClass('admin-sidebar--offen')
  })
})
