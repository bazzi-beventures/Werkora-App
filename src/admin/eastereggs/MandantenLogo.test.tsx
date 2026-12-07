import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, screen } from '@testing-library/react'
import MandantenLogo from './MandantenLogo'
import type { UserInfo } from '../../api/auth'

// Spec docs/specs/eastereggs.md §8 — Weihnachts-Eier am Mandantenlogo.

function nutzer(flag: Record<string, unknown> | null = { enabled: true }): UserInfo {
  return {
    authorized_user_id: 'u-1', username: 'buero', display_name: 'Büro',
    email: 'b@test.ch', staff_id: 's-1', staff_name: 'Büro',
    tenant_id: 't-1', role: 'admin',
    consent_version: '1.1', consent_required: false,
    enabled_modules: [],
    feature_flags: flag ? { eastereggs: flag } : {},
  }
}

const ADVENT2 = new Date(2026, 11, 7, 9)
const SOMMER = new Date(2026, 6, 1, 9)

function zeige(user: UserInfo, jetzt = ADVENT2) {
  return render(<MandantenLogo user={user} logoUrl="/logo.png" tenantName="Gehlhaar" jetzt={jetzt} />)
}

beforeEach(() => {
  localStorage.clear()
  HTMLCanvasElement.prototype.getContext = vi.fn(() => null) as never
})

describe('MandantenLogo', () => {
  it('zeigt ohne Flag nur das Logo', () => {
    const { container } = zeige(nutzer(null))
    expect(screen.getByAltText('Gehlhaar')).toBeTruthy()
    expect(container.querySelector('.xmas-logo')).toBeNull()
  })

  it('zeigt ausserhalb der Weihnachtszeit nur das Logo', () => {
    const { container } = zeige(nutzer(), SOMMER)
    expect(container.querySelector('.xmas-logo')).toBeNull()
  })

  it('setzt im Advent Mütze, Kerzen, Sprechblase und Schnee-Knopf', () => {
    const { container } = zeige(nutzer())
    expect(container.querySelector('.xmas-muetze')).not.toBeNull()
    expect(screen.getByRole('img', { name: '2. Advent' })).toBeTruthy()
    expect(screen.getAllByTestId('kerze-brennt')).toHaveLength(2)
    expect(screen.getByText(/klick mal aufs Logo/)).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Schnee fallen lassen' })).toBeTruthy()
  })

  it('lässt jeden Effekt einzeln abschalten', () => {
    const { container } = zeige(nutzer({
      enabled: true, weihnachtsmuetze: false, adventskerzen: true,
      sprechblase: false, schneeflocken: false,
    }))
    expect(container.querySelector('.xmas-muetze')).toBeNull()
    expect(screen.getAllByTestId('kerze-brennt')).toHaveLength(2)
    expect(screen.queryByText(/klick mal aufs Logo/)).toBeNull()
    expect(screen.queryByRole('button', { name: 'Schnee fallen lassen' })).toBeNull()
  })

  it('zeigt die Sprechblase nur einmal am Tag und schliesst sie beim Klick', () => {
    const erst = zeige(nutzer())
    fireEvent.click(screen.getByRole('button', { name: 'Schnee fallen lassen' }))
    expect(screen.queryByText(/klick mal aufs Logo/)).toBeNull()
    erst.unmount()
    zeige(nutzer())
    expect(screen.queryByText(/klick mal aufs Logo/)).toBeNull()
  })

  it('blendet die Sprechblase nach ein paar Sekunden aus', () => {
    vi.useFakeTimers()
    try {
      zeige(nutzer())
      expect(screen.getByText(/klick mal aufs Logo/)).toBeTruthy()
      act(() => { vi.advanceTimersByTime(13_000) })
      expect(screen.queryByText(/klick mal aufs Logo/)).toBeNull()
    } finally {
      vi.useRealTimers()
    }
  })

  it('zeigt nichts, wenn das Logo nicht lädt', () => {
    const { container } = zeige(nutzer())
    fireEvent.error(screen.getByAltText('Gehlhaar'))
    expect(container.firstChild).toBeNull()
  })
})
