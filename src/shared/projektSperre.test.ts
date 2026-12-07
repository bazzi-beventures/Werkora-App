import { afterEach, describe, expect, it, vi } from 'vitest'
import { apiFetch, ApiError } from '../api/client'
import { alsProjektSperre, mitTrotzdem, registriereProjektSperre } from './projektSperre'

const SPERRE = {
  code: 'projekt_abgeschlossen', message: 'Das Projekt «Welti» ist abgeschlossen.',
  project_id: 'p1', project_name: 'Welti', project_status: 'abgeschlossen',
  aktion: 'Eine neue Rechnung', trotzdem_erlaubt: true,
}

function res(status: number, body: unknown): Response {
  return {
    ok: status < 400, status, statusText: '', url: '',
    json: async () => body,
    headers: { get: () => null },
  } as unknown as Response
}

describe('alsProjektSperre', () => {
  it('erkennt nur den Code mit Projekt-id', () => {
    expect(alsProjektSperre(SPERRE)?.project_id).toBe('p1')
    expect(alsProjektSperre({ ...SPERRE, code: 'anders' })).toBeNull()
    expect(alsProjektSperre({ ...SPERRE, project_id: '' })).toBeNull()
    expect(alsProjektSperre('projekt_abgeschlossen')).toBeNull()
  })
  it('hängt den Trotzdem-Parameter richtig an', () => {
    expect(mitTrotzdem('/a')).toBe('/a?trotz_abschluss=1')
    expect(mitTrotzdem('/a?x=1')).toBe('/a?x=1&trotz_abschluss=1')
  })
})

describe('apiFetch bei abgeschlossenem Projekt', () => {
  let abmelden: (() => void) | null = null
  afterEach(() => { abmelden?.(); abmelden = null; vi.unstubAllGlobals() })

  it('ohne angemeldeten Dialog bleibt es beim Fehler mit Klartext', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(res(409, { detail: SPERRE })))
    const fehler = await apiFetch('/pwa/admin/invoices/generate', { method: 'POST' }).catch((e: ApiError) => e) as ApiError
    expect(fehler).toBeInstanceOf(ApiError)
    expect(fehler.code).toBe('projekt_abgeschlossen')
    expect(fehler.message).toContain('Welti')
  })

  it('nach «reaktivieren» läuft derselbe Aufruf nochmals', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(res(409, { detail: SPERRE }))
      .mockResolvedValueOnce(res(200, { ok: true }))
    vi.stubGlobal('fetch', fetchMock)
    abmelden = registriereProjektSperre(async () => 'nochmal')
    await expect(apiFetch('/pwa/admin/quotes', { method: 'POST', body: '{}' })).resolves.toEqual({ ok: true })
    expect(fetchMock.mock.calls[1][0]).toMatch(/\/pwa\/admin\/quotes$/)
  })

  it('«trotzdem» wiederholt mit Parameter, abbrechen wirft', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(res(409, { detail: SPERRE }))
      .mockResolvedValueOnce(res(200, { ok: true }))
    vi.stubGlobal('fetch', fetchMock)
    abmelden = registriereProjektSperre(async () => 'trotzdem')
    await apiFetch('/pwa/admin/invoices/generate', { method: 'POST' })
    expect(fetchMock.mock.calls[1][0]).toMatch(/trotz_abschluss=1$/)

    abmelden()
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(res(409, { detail: SPERRE })))
    abmelden = registriereProjektSperre(async () => null)
    await expect(apiFetch('/pwa/admin/quotes', { method: 'POST' })).rejects.toBeInstanceOf(ApiError)
  })
})
