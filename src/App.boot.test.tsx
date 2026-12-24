import { describe, it, expect, beforeEach, vi } from 'vitest'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import App from './App'
import { getMe, getTenantInfo, UserInfo } from './api/auth'
import { getBreadcrumbs, clearBreadcrumbs } from './shared/breadcrumbs'
import { ApiError } from './api/client'
import { SK } from './api/storageKeys'
import { START_TIMEOUT_MS, loadStartSnapshot, saveMeSnapshot } from './api/startSnapshot'

// Der Boot-Pfad der App: von `screen === 'loading'` auf den ersten echten Screen.
//
// Warum es diese Datei gibt: am 2026-08-24 stand in App.tsx ein `useEffect`
// UNTERHALB der frühen Returns (`if (screen === 'loading') return …`). Im ersten
// Render wurde er nie erreicht, ab dem Wechsel auf 'pin'/'home' plötzlich schon —
// React zählt dann mehr Hooks als zuvor, wirft Fehler #310 und unmountet den
// gesamten Baum. Ergebnis auf Staging: eine komplett weisse Seite. Alle Tests
// waren grün, weil kein einziger diesen Übergang durchlief — sie rendern immer
// nur einzelne Screens. Genau diese Lücke schliesst dieser Test.
//
// Die Bildschirme hinter dem Boot sind bewusst gestubbt: geprüft wird der
// Übergang in App.tsx, nicht was HomeScreen lädt.
vi.mock('./api/auth', async () => {
  const actual = await vi.importActual<typeof import('./api/auth')>('./api/auth')
  return { ...actual, getMe: vi.fn(), getTenantInfo: vi.fn() }
})
vi.mock('./screens/HomeScreen', () => ({ default: () => <div>home-stub</div> }))
vi.mock('./screens/ArbeitsZeitScreen', () => ({
  default: ({ onNavHome }: { onNavHome: () => void }) => <button onClick={onNavHome}>stempeln-stub</button>,
}))
// Der Admin-Bereich wird nachgeladen (Charge O5) — gestubbt, geprüft wird der Übergang.
// Dass er nicht im Einstieg landet, hält einstieg.guard.test.mjs fest.
vi.mock('./admin/AdminApp', () => ({ default: () => <div>admin-stub</div> }))
vi.mock('./auth/PinScreen', () => ({ default: () => <div>pin-stub</div> }))
vi.mock('./auth/LoginScreen', () => ({ default: () => <div>login-stub</div> }))
vi.mock('./api/registerSW', () => ({ registerPwaUpdates: () => {} }))

const mockGetMe = vi.mocked(getMe)
const mockTenant = vi.mocked(getTenantInfo)

function user(overrides: Partial<UserInfo> = {}): UserInfo {
  return {
    authorized_user_id: 'u1',
    username: 'monteur',
    display_name: 'Monteur',
    email: null,
    staff_id: 's1',
    staff_name: 'Monteur',
    tenant_id: 't1',
    role: 'mitarbeiter',
    consent_version: '1',
    consent_required: false,
    enabled_modules: [],
    ...overrides,
  }
}

beforeEach(() => {
  localStorage.clear()
  clearBreadcrumbs()
  vi.clearAllMocks()
  mockTenant.mockRejectedValue(new Error('kein Branding im Test'))
})

describe('App — Boot-Übergang aus dem Ladebildschirm', () => {
  it('zeigt den PIN-Screen, wenn keine Sitzung besteht (kein leerer Baum)', async () => {
    mockGetMe.mockRejectedValue(new Error('401'))

    const { container } = render(<App />)
    expect(screen.getByText('Laden…')).toBeInTheDocument()

    await waitFor(() => expect(screen.getByText('pin-stub')).toBeInTheDocument())
    // Die eigentliche Regression: bei Fehler #310 räumt React den Baum leer.
    expect(container.innerHTML).not.toBe('')
  })

  it('zeigt die Startseite, wenn eine Sitzung besteht (kein leerer Baum)', async () => {
    mockGetMe.mockResolvedValue(user())

    const { container } = render(<App />)
    await waitFor(() => expect(screen.getByText('home-stub')).toBeInTheDocument())
    expect(container.innerHTML).not.toBe('')
  })

  it('blendet die Hilfe-Blase ein, sobald Modul und Flag gesetzt sind', async () => {
    mockGetMe.mockResolvedValue(user({
      enabled_modules: ['support'],
      feature_flags: { support_pwa: { enabled: true } },
    }))

    render(<App />)
    await waitFor(() => expect(screen.getByText('home-stub')).toBeInTheDocument())
    expect(screen.getByRole('button', { name: /hilfe/i })).toBeInTheDocument()
  })

  it('hält den Screenwechsel als Breadcrumb fest', async () => {
    mockGetMe.mockResolvedValue(user())

    render(<App />)
    // Auf die Spur warten, nicht auf den Bildschirm: `trackNav` läuft in einem
    // Effekt, und unter Last (voller Testlauf) kann der sichtbare Stub eine
    // Runde vor dessen Ausführung da sein. Die Zusage bleibt dieselbe.
    await waitFor(() => expect(getBreadcrumbs().map(b => b.detail)).toEqual(['loading', 'home']))
    expect(screen.getByText('home-stub')).toBeInTheDocument()
  })
})

// docs/specs/sicherheits-audit-2026-11.md §5.3.1
describe('App — abgelaufene Sitzung', () => {
  it('räumt Lesepaket und Snapshot wie das Abmelden, nicht aber wartende Stempel', async () => {
    mockGetMe.mockResolvedValue(user())
    render(<App />)
    await waitFor(() => expect(screen.getByText('home-stub')).toBeInTheDocument())
    localStorage.setItem('offline-lesepaket:u1', '{}')
    localStorage.setItem('zeit_offline_queue:u1', '[1]')
    expect(loadStartSnapshot('u1')).not.toBeNull()

    act(() => { window.dispatchEvent(new CustomEvent('auth:expired')) })

    expect(screen.queryByText('home-stub')).toBeNull()
    expect(localStorage.getItem('offline-lesepaket:u1')).toBeNull()
    expect(loadStartSnapshot('u1')).toBeNull()
    expect(localStorage.getItem('zeit_offline_queue:u1')).toBe('[1]')
  })
})

// docs/specs/pwa-neuladen.md §3.5: Start aus dem letzten Stand.
describe('App — Start aus dem Snapshot', () => {
  const merke = (u: UserInfo) => {
    localStorage.setItem(SK.AUTHORIZED_USER_ID, u.authorized_user_id)
    localStorage.setItem(SK.TENANT_SLUG, 'muster')
    saveMeSnapshot(u)
  }

  it('zeichnet nach 5 s aus dem Snapshot, wenn /pwa/me hängt', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    try {
      merke(user())
      mockGetMe.mockReturnValue(new Promise(() => {}))
      render(<App />)
      expect(screen.getByText('Laden…')).toBeInTheDocument()
      await vi.advanceTimersByTimeAsync(START_TIMEOUT_MS + 10)
      await waitFor(() => expect(screen.getByText('home-stub')).toBeInTheDocument())
    } finally {
      vi.useRealTimers()
    }
  })

  it('ohne Netz: Snapshot statt Login', async () => {
    merke(user())
    mockGetMe.mockRejectedValue(new ApiError(0, 'Keine Internetverbindung'))
    render(<App />)
    await waitFor(() => expect(screen.getByText('home-stub')).toBeInTheDocument())
  })

  describe('Offline-Frist (sicherheits-audit-2026-11.md §5.3.2)', () => {
    const vorTagen = (tage: number, u = user({ enabled_modules: ['timekeeping'] })) => {
      merke(u)
      const snap = JSON.parse(localStorage.getItem('start-snapshot:u1')!)
      snap.bestaetigtAm = new Date(Date.now() - tage * 24 * 3600 * 1000).toISOString()
      localStorage.setItem('start-snapshot:u1', JSON.stringify(snap))
      mockGetMe.mockRejectedValue(new ApiError(0, 'Keine Internetverbindung'))
    }

    it('nach 4 Tagen ohne Netz geht alles weiter', async () => {
      vorTagen(4)
      render(<App />)
      expect(await screen.findByText('home-stub')).toBeInTheDocument()
    })

    it('nach 6 Tagen nur noch stempeln, und zurück geht es nicht zu den Daten', async () => {
      vorTagen(6)
      render(<App />)
      expect(await screen.findByText('Bitte einmal mit Netz öffnen')).toBeInTheDocument()
      expect(screen.queryByText('home-stub')).toBeNull()

      fireEvent.click(screen.getByRole('button', { name: 'Arbeitszeit stempeln' }))
      fireEvent.click(await screen.findByText('stempeln-stub'))   // «Home» der Stempelmaske
      expect(await screen.findByText('Bitte einmal mit Netz öffnen')).toBeInTheDocument()
    })

    it('gilt auch für den Admin-Bereich', async () => {
      vorTagen(6, user({ role: 'admin' }))
      render(<App />)
      expect(await screen.findByText('Bitte einmal mit Netz öffnen')).toBeInTheDocument()
      expect(screen.queryByText('admin-stub')).toBeNull()
    })

    it('kommt das Netz zurück, geht es ohne Neustart weiter', async () => {
      vorTagen(6)
      render(<App />)
      await screen.findByText('Bitte einmal mit Netz öffnen')
      mockGetMe.mockResolvedValue(user())
      // Wiederholt melden: unter Last hört der Effekt erst kurz nach dem Bild zu.
      await waitFor(() => {
        window.dispatchEvent(new Event('online'))
        expect(screen.getByText('home-stub')).toBeInTheDocument()
      })
    })

    it('ohne Erfolg sagt der Knopf, dass noch keine Verbindung da ist', async () => {
      vorTagen(6)
      render(<App />)
      fireEvent.click(await screen.findByRole('button', { name: 'Nochmals verbinden' }))
      expect(await screen.findByText('Noch keine Verbindung.')).toBeInTheDocument()
    })
  })

  it('abgelaufene Sitzung: zum Login, auch mit Snapshot', async () => {
    merke(user())
    mockGetMe.mockRejectedValue(new ApiError(401, 'Sitzung abgelaufen'))
    render(<App />)
    await waitFor(() => expect(screen.getByText('login-stub')).toBeInTheDocument())
  })

  it('eine schnelle Antwort ersetzt den Snapshot', async () => {
    merke(user({ display_name: 'Alt' }))
    mockGetMe.mockResolvedValue(user({ display_name: 'Neu' }))
    render(<App />)
    await waitFor(() => expect(screen.getByText('home-stub')).toBeInTheDocument())
    expect(loadStartSnapshot('u1')?.me?.display_name).toBe('Neu')
  })
})

describe('App — Admin-Bereich als eigener Chunk', () => {
  it('ein Admin landet nach dem Nachladen im Admin-Bereich', async () => {
    mockGetMe.mockResolvedValue(user({ role: 'admin' }))

    render(<App />)
    expect(await screen.findByText('admin-stub')).toBeInTheDocument()
  })
})

// docs/specs/sicherheits-audit-2026-11.md §5.3.3
describe('App — Sperre fürs Büro', () => {
  const chefin = () => user({
    role: 'management', enabled_modules: ['timekeeping'], feature_flags: { app_sperre: { enabled: true } },
  })
  const gesternBenutzt = () => localStorage.setItem(
    SK.APP_SPERRE, JSON.stringify({ konto: 'u1', zuletzt: Date.now() - 24 * 3600 * 1000 }))

  beforeEach(() => {
    window.matchMedia = vi.fn((q: string) => ({
      matches: q === '(pointer: coarse)', addEventListener: vi.fn(), removeEventListener: vi.fn(),
    })) as unknown as typeof window.matchMedia
  })

  it('steht nach langer Pause beim Start über der App', async () => {
    gesternBenutzt()
    mockGetMe.mockResolvedValue(chefin())
    render(<App />)
    expect(await screen.findByRole('dialog', { name: 'App gesperrt' })).toBeInTheDocument()
  })

  it('lässt ohne Netz stempeln und steht danach wieder da', async () => {
    gesternBenutzt()
    Object.defineProperty(navigator, 'onLine', { value: false, configurable: true })
    try {
      mockGetMe.mockResolvedValue(chefin())
      render(<App />)
      fireEvent.click(await screen.findByRole('button', { name: 'Arbeitszeit stempeln' }))
      expect(screen.queryByRole('dialog', { name: 'App gesperrt' })).toBeNull()
      fireEvent.click(await screen.findByText('stempeln-stub'))
      expect(await screen.findByRole('dialog', { name: 'App gesperrt' })).toBeInTheDocument()
    } finally {
      Object.defineProperty(navigator, 'onLine', { value: true, configurable: true })
    }
  })
})
