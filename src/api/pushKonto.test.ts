import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { logout } from './auth'
import { apiFetch } from './client'
import { gleichePushAb, loesePush, schaltePushAus, schaltePushEin } from './pushKonto'

// Geteiltes Tablet (docs/specs/sicherheits-audit-2026-11.md §5.3.5): bis 2026-12
// bekam der Nachfolger die Pushes des Vorgängers. Gefälscht wird der Browser
// (PushManager) und der Server; api/push.ts läuft echt mit.

vi.mock('./client', () => ({ apiFetch: vi.fn() }))

const KEY = new Uint8Array([1, 2, 3])
let abo: { endpoint: string } | null
let bereit: Promise<unknown>
let nr: number

function neuesAbo() {
  const a = {
    endpoint: `https://fcm.googleapis.com/${++nr}`,
    options: { applicationServerKey: KEY.buffer },
    toJSON: () => ({ keys: { p256dh: 'p', auth: 'a' } }),
    unsubscribe: async () => { abo = null; return true },
  }
  abo = a
  return a
}

const aufrufe = () => vi.mocked(apiFetch).mock.calls.map(c => c[0]).filter(p => p !== '/pwa/push/public-key')

beforeEach(() => {
  localStorage.clear()
  abo = null
  nr = 0
  bereit = Promise.resolve({ pushManager: { getSubscription: async () => abo, subscribe: async () => neuesAbo() } })
  vi.stubGlobal('PushManager', class {})
  vi.stubGlobal('Notification', { permission: 'granted', requestPermission: vi.fn(async () => 'granted') })
  Object.defineProperty(navigator, 'serviceWorker', { configurable: true, value: { get ready() { return bereit } } })
  vi.mocked(apiFetch).mockReset().mockImplementation(async path =>
    path === '/pwa/push/public-key' ? { public_key: btoa('\x01\x02\x03'), enabled: true } : { status: 'ok' })
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  Reflect.deleteProperty(navigator, 'serviceWorker')
})

describe('Push am geteilten Gerät', () => {
  it('Abmelden löst das Abo, solange die Sitzung noch gilt', async () => {
    await schaltePushEin('anna')
    vi.mocked(apiFetch).mockClear()
    await logout()
    expect(aufrufe()).toEqual(['/pwa/push/unsubscribe', '/pwa/auth/logout'])
    expect(abo).toBeNull()
  })

  it('Nachfolger bekommt nichts, der Rückkehrer hat seine Pushes ohne Zutun wieder', async () => {
    await schaltePushEin('anna')
    await loesePush()
    await gleichePushAb('beat')
    expect(abo).toBeNull()

    await gleichePushAb('anna')
    expect(abo).not.toBeNull()
    expect(aufrufe().slice(-1)).toEqual(['/pwa/push/subscribe'])
  })

  it('abgelaufene Sitzung: das fremde Abo endet bei der nächsten Anmeldung', async () => {
    await schaltePushEin('anna')
    vi.mocked(apiFetch).mockClear()
    await gleichePushAb('beat')
    expect(abo).toBeNull()
    expect(apiFetch).not.toHaveBeenCalled()
  })

  it('eigenes Handy: Neuanmeldung nach Ablauf lässt das Abo stehen', async () => {
    await schaltePushEin('anna')
    const vorher = abo
    vi.mocked(apiFetch).mockClear()
    await gleichePushAb('anna')
    expect(abo).toBe(vorher)
    expect(apiFetch).not.toHaveBeenCalled()
  })

  it('nach einer neuen Anmeldung meldet sich das eigene Abo wieder (Server hat es gelöscht)', async () => {
    await schaltePushEin('anna')
    const vorher = abo
    vi.mocked(apiFetch).mockClear()
    await gleichePushAb('anna', true)
    expect(abo).toBe(vorher)
    expect(aufrufe()).toEqual(['/pwa/push/subscribe'])
  })

  it('Abo aus der Zeit davor geht an das angemeldete Konto über', async () => {
    const alt = neuesAbo()
    await gleichePushAb('beat')
    expect(abo).toBe(alt)
    expect(aufrufe()).toEqual(['/pwa/push/subscribe'])
  })

  it('wer ausgeschaltet hat, bekommt sie nicht zurück', async () => {
    await schaltePushEin('anna')
    await schaltePushAus('anna')
    await gleichePushAb('anna')
    expect(abo).toBeNull()
  })

  it('fragt nie von sich aus nach der Erlaubnis', async () => {
    localStorage.setItem('push-an:anna', '1')
    Object.assign(Notification, { permission: 'default' })
    await gleichePushAb('anna')
    expect(Notification.requestPermission).not.toHaveBeenCalled()
  })

  it('Betreiber-Seite: ohne Vermerk bleibt das Abo beim Abmelden unangetastet', async () => {
    const support = neuesAbo()
    await logout()
    expect(abo).toBe(support)
    expect(aufrufe()).toEqual(['/pwa/auth/logout'])
  })

  it('hängender Service-Worker hält das Abmelden nicht auf', async () => {
    localStorage.setItem('push-geraet', 'anna')
    bereit = new Promise(() => {})
    vi.useFakeTimers()
    const fertig = logout()
    await vi.advanceTimersByTimeAsync(4000)
    await fertig
    expect(aufrufe()).toEqual(['/pwa/auth/logout'])
    expect(localStorage.getItem('push-geraet')).toBe('anna')
  })
})
