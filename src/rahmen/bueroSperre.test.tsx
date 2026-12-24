// App-Sperre fürs Büro (docs/specs/sicherheits-audit-2026-11.md §5.3.3).
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { UserInfo } from '../api/auth'
import { ApiError, apiFetch } from '../api/client'
import { SK } from '../api/storageKeys'
import { BueroSperre } from './BueroSperre'
import { SPERRE_NACH_MS, holeWege, merkeNutzung, sperreGilt, zuLangeWeg } from './bueroSperre'
import { useBueroSperre } from './useBueroSperre'

vi.mock('../api/client', async () => ({
  ...await vi.importActual<typeof import('../api/client')>('../api/client'), apiFetch: vi.fn(),
}))
const api = vi.mocked(apiFetch)
const get = vi.fn()

const buero = (extra: Partial<UserInfo> = {}) => ({
  authorized_user_id: 'u1', display_name: 'Anna Muster', role: 'management',
  feature_flags: { app_sperre: { enabled: true } }, ...extra,
}) as UserInfo

function geraet(handy: boolean) {
  window.matchMedia = vi.fn((q: string) => ({ matches: handy && q === '(pointer: coarse)' })) as unknown as typeof window.matchMedia
}
function sichtbar(zustand: 'hidden' | 'visible') {
  Object.defineProperty(document, 'visibilityState', { value: zustand, configurable: true })
  document.dispatchEvent(new Event('visibilitychange'))
}

function App({ user }: { user: UserInfo | null }) {
  const { gesperrt, oeffne } = useBueroSperre(user)
  return (
    <>
      <input aria-label="Offerte" />
      {gesperrt && user && <BueroSperre user={user} onOffen={() => oeffne(user.authorized_user_id)} onAbgemeldet={() => {}} onStempeln={() => {}} />}
    </>
  )
}
const zu = () => screen.queryByRole('dialog', { name: 'App gesperrt' })

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true, now: new Date('2026-12-23T08:00:00Z') })
  localStorage.clear()
  geraet(true)
  sichtbar('visible')
  api.mockReset().mockResolvedValue({ rp_id: 'app.example', passkeys: ['AAAA'] })
  get.mockReset().mockRejectedValue(new DOMException('', 'NotAllowedError'))
  Object.defineProperty(navigator, 'credentials', { value: { get }, configurable: true })
  vi.stubGlobal('PublicKeyCredential', class {})
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  Object.defineProperty(navigator, 'onLine', { value: true, configurable: true })
})

const warte = (ms: number) => act(() => { vi.setSystemTime(Date.now() + ms) })
async function gesperrteApp() {
  merkeNutzung('u1')
  await holeWege('u1')
  warte(SPERRE_NACH_MS)
  render(<App user={buero()} />)
  expect(zu()).toBeInTheDocument()
}

describe('wen die Sperre trifft', () => {
  it('Büro am Handy ja; Monteur, Computer und ausgeschaltetes Flag nein', () => {
    expect(sperreGilt(buero())).toBe(true)
    expect(sperreGilt(buero({ role: 'project_manager' }))).toBe(true)
    expect(sperreGilt(buero({ role: 'user' }))).toBe(false)
    expect(sperreGilt(buero({ feature_flags: {} }))).toBe(false)
    expect(sperreGilt(null)).toBe(false)
    geraet(false)
    expect(sperreGilt(buero())).toBe(false)
  })
})

describe('wann sie greift', () => {
  it('nach 15 Minuten im Hintergrund, nicht vorher; die Eingabe bleibt stehen', () => {
    render(<App user={buero()} />)
    fireEvent.change(screen.getByLabelText('Offerte'), { target: { value: 'Bad' } })
    act(() => sichtbar('hidden'))
    warte(SPERRE_NACH_MS - 1000)
    act(() => sichtbar('visible'))
    expect(zu()).toBeNull()
    act(() => sichtbar('hidden'))
    warte(SPERRE_NACH_MS)
    act(() => sichtbar('visible'))
    expect(zu()).toBeInTheDocument()
    expect(screen.getByLabelText('Offerte')).toHaveValue('Bad')
  })

  it('auch nach einem Neustart, und sie lässt sich nicht wegstarten', async () => {
    await gesperrteApp()
    expect(zuLangeWeg('u1')).toBe(true)
    warte(1000)
    act(() => sichtbar('hidden'))
    act(() => sichtbar('visible'))
    expect(zuLangeWeg('u1')).toBe(true)
  })

  it('nicht, solange die App offen ist', () => {
    render(<App user={buero()} />)
    act(() => { vi.advanceTimersByTime(2 * SPERRE_NACH_MS) })
    expect(zu()).toBeNull()
    expect(zuLangeWeg('u1')).toBe(false)
  })

  it('eine zurückgestellte Uhr sperrt; ein anderes Konto und ein leerer Speicher nicht', () => {
    merkeNutzung('u1')
    expect(zuLangeWeg('u2')).toBe(false)
    vi.setSystemTime(Date.now() - SPERRE_NACH_MS)
    expect(zuLangeWeg('u1')).toBe(true)
    localStorage.clear()
    expect(zuLangeWeg('u1')).toBe(false)
  })
})

describe('womit sie aufgeht', () => {
  it('Fingerabdruck, auch ohne Netz', async () => {
    await gesperrteApp()
    Object.defineProperty(navigator, 'onLine', { value: false, configurable: true })
    act(() => { window.dispatchEvent(new Event('offline')) })
    expect(screen.queryByLabelText('Passwort')).toBeNull()
    expect(screen.getByRole('button', { name: 'Arbeitszeit stempeln' })).toBeInTheDocument()
    api.mockRejectedValue(new ApiError(0, 'offline'))
    get.mockResolvedValue({ id: 'AAAA' })
    fireEvent.click(screen.getByRole('button', { name: /Fingerabdruck/ }))
    await waitFor(() => expect(zu()).toBeNull())
    expect(get.mock.calls[0][0].publicKey).toMatchObject({ rpId: 'app.example', userVerification: 'required' })
    expect(zuLangeWeg('u1')).toBe(false)
  })

  it('fragt nur von selbst, wenn der Passkey auf diesem Gerät eingerichtet wurde', async () => {
    await gesperrteApp()
    expect(get).not.toHaveBeenCalled()
    localStorage.setItem(SK.AUTHORIZED_USER_ID, 'u1')
    get.mockResolvedValue({ id: 'AAAA' })
    render(<App user={buero()} />)
    await waitFor(() => expect(get).toHaveBeenCalledTimes(1))
  })

  it('nicht mit dem Passkey eines Kollegen am selben Gerät', async () => {
    await gesperrteApp()
    get.mockResolvedValue({ id: 'BBBB' })
    fireEvent.click(screen.getByRole('button', { name: /Fingerabdruck/ }))
    await screen.findByRole('alert')
    expect(zu()).toBeInTheDocument()
  })

  it('Passwort: falsch bleibt zu, richtig geht auf', async () => {
    await gesperrteApp()
    const eingeben = () => {
      fireEvent.change(screen.getByLabelText('Passwort'), { target: { value: 'geheim' } })
      fireEvent.click(screen.getByRole('button', { name: 'Mit Passwort entsperren' }))
    }
    api.mockRejectedValueOnce(new ApiError(400, 'passwort_falsch'))
    eingeben()
    expect(await screen.findByText('Passwort falsch.')).toBeInTheDocument()
    expect(zu()).toBeInTheDocument()
    api.mockResolvedValueOnce({ status: 'ok' })
    eingeben()
    await waitFor(() => expect(zu()).toBeNull())
  })
})
