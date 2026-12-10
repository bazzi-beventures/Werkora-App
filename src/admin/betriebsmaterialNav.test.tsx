/**
 * Navigationspunkt «Betriebsmaterial» unter Operativ — docs/specs/indirect-materials.md
 * §14.2: nur mit Lager-Modul und Beta-Flag (AdminApp setzt dann `badges.betriebsmaterial`),
 * mit der Zahl der Pendenzen; alte Sprungziele `indirect:…` werden umgeleitet.
 */
import { describe, it, expect, vi } from 'vitest'
import { act, render, renderHook, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import AdminSidebar from './AdminSidebar'
import MobileNav from './MobileNav'
import { SCREEN_TITLES } from './screenTitles'
import { useAdminNav } from './useAdminNav'

const basis = {
  screen: 'dashboard' as const, onLoggedOut: () => {}, onSwitchToUser: () => {},
  displayName: 'Petra Büro', role: 'admin', tenantName: 'Muster AG', enabledModules: ['inventory'],
}

describe('Navigationspunkt «Betriebsmaterial»', () => {
  it('steht in der Seitenleiste nur mit Flag, unter Operativ, mit Zahl und Beta-Abzeichen', async () => {
    const onNav = vi.fn()
    const { rerender } = render(<AdminSidebar {...basis} onNav={onNav} badges={{}} />)
    expect(screen.queryByTitle('Betriebsmaterial')).toBeNull()

    rerender(<AdminSidebar {...basis} onNav={onNav} badges={{ betriebsmaterial: 4 }} />)
    const punkt = screen.getByTitle('Betriebsmaterial')
    expect(within(punkt).getByText('4')).toBeInTheDocument()
    expect(within(punkt).getByText('Beta')).toBeInTheDocument()
    const titel = Array.from(document.querySelectorAll('.admin-nav-item')).map(b => b.getAttribute('title'))
    expect(titel.indexOf('Betriebsmaterial')).toBeLessThan(titel.indexOf('Material / Lager'))
    await userEvent.click(punkt)
    expect(onNav).toHaveBeenCalledWith('indirect-materials')
  })

  it('steht am Handy im «Mehr»-Menü', async () => {
    const onNav = vi.fn()
    render(<MobileNav {...basis} onNav={onNav} badges={{ betriebsmaterial: 0 }} />)
    await userEvent.click(screen.getByRole('button', { name: /Mehr/ }))
    const punkt = screen.getByRole('button', { name: /^Betriebsmaterial/ })
    expect(within(punkt).queryByText('0')).toBeNull()
    await userEvent.click(punkt)
    expect(onNav).toHaveBeenCalledWith('indirect-materials', undefined)
  })

  it('hat den Titel «Betriebsmaterial»', () => {
    expect(SCREEN_TITLES['indirect-materials']).toBe('Betriebsmaterial')
  })

  it('leitet alte Ziele um: Vorgänge nach Operativ, Stammdaten in die neuen Reiter', () => {
    const { result } = renderHook(() => useAdminNav())
    act(() => result.current.nav('materials', 'indirect:meldungen'))
    expect(result.current.screen).toBe('indirect-materials')
    expect(result.current.detailId).toBe('meldungen')
    act(() => result.current.nav('materials', 'indirect:fahrzeug:v-1'))
    expect(result.current.screen).toBe('materials')
    expect(result.current.detailId).toBe('fahrzeuge:v-1')
    act(() => result.current.nav('materials', 'lager'))
    expect(result.current.detailId).toBe('lager')
  })
})
