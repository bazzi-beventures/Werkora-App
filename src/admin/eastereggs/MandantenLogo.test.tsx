import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, screen } from '@testing-library/react'
import MandantenLogo from './MandantenLogo'
import type { UserInfo } from '../../api/auth'

const stop = vi.hoisted(() => vi.fn())
vi.mock('./snow', () => ({
  lassSchneien: () => ({ add: vi.fn(), stop }),
  mehrSchnee: vi.fn(),
}))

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
  stop.mockReset()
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

  it('zeigt im Advent Sprechblase und Schnee-Knopf', () => {
    zeige(nutzer())
    expect(screen.getByText(/klick mal aufs Logo/)).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Schnee fallen lassen' })).toBeTruthy()
  })

  it('lässt jeden Effekt einzeln abschalten', () => {
    const { container } = zeige(nutzer({
      enabled: true, weihnachtsmuetze: false, adventskerzen: false,
      sprechblase: false, schneeflocken: false,
    }))
    expect(container.querySelector('.xmas-logo')).toBeNull()
    expect(screen.getByAltText('Gehlhaar')).toBeTruthy()
  })

  it('zeigt ohne Schnee auch keine Sprechblase', () => {
    zeige(nutzer({ enabled: true, schneeflocken: false }))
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

  it('beendet den Schnee mit einem Klick irgendwohin', () => {
    zeige(nutzer())
    const logo = screen.getByRole('button', { name: 'Schnee fallen lassen' })
    fireEvent.click(logo)
    fireEvent.pointerDown(logo)
    expect(stop).not.toHaveBeenCalled()
    fireEvent.pointerDown(document.body)
    expect(stop).toHaveBeenCalledTimes(1)
  })

  it('beendet den Schnee mit Escape', () => {
    zeige(nutzer())
    fireEvent.click(screen.getByRole('button', { name: 'Schnee fallen lassen' }))
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(stop).toHaveBeenCalledTimes(1)
  })

  it('lässt am 24. Dezember den Schlitten fliegen, mit eigenem Canvas', () => {
    const { container } = zeige(nutzer(), new Date(2026, 11, 24, 9))
    expect(container.querySelectorAll('canvas.xmas-schnee')).toHaveLength(2)
    expect(screen.getByRole('button', { name: 'Schnee fallen lassen' })).toBeTruthy()
  })

  it('zündet an Silvester Feuerwerk statt Schnee', () => {
    zeige(nutzer(), new Date(2026, 11, 31, 9))
    expect(screen.getByRole('button', { name: 'Feuerwerk zünden' })).toBeTruthy()
  })

  it('lässt Schlitten und Feuerwerk einzeln abschalten', () => {
    const { container } = zeige(nutzer({ enabled: true, schlitten: false }), new Date(2026, 11, 25, 9))
    expect(container.querySelectorAll('canvas.xmas-schnee')).toHaveLength(1)
    zeige(nutzer({ enabled: true, feuerwerk: false }), new Date(2027, 0, 1, 9))
    expect(screen.queryByRole('button', { name: 'Feuerwerk zünden' })).toBeNull()
  })

  it('ist ab dem 27. Dezember aus, das Feuerwerk an Silvester bleibt', () => {
    const { container, unmount } = zeige(nutzer(), new Date(2026, 11, 27, 9))
    expect(container.querySelector('.xmas-logo')).toBeNull()
    unmount()
    zeige(nutzer(), new Date(2026, 11, 31, 9))
    expect(screen.getByRole('button', { name: 'Feuerwerk zünden' })).toBeTruthy()
    expect(screen.queryByText(/klick mal aufs Logo/)).toBeNull()
  })
})
