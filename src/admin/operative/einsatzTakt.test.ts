// Langsamer Takt der Einsatzplanung (einsatzTakt.ts, tech-schulden-2026-12.md §5.1):
// Einsatz-Stand, Reservationen, Nachfass-Fälle und Skill-Pillen pollen einmal je Minute — aber nicht
// im versteckten Tab und nicht offline. Vorher lief für die ersten drei ein nacktes
// `setInterval`, das nie anhielt, und die Pillen pollten offline weiter.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, renderHook } from '@testing-library/react'

vi.mock('../../api/serviceBegleitung', () => ({
  fetchEinsatzStaende: vi.fn(async (date: string) => ({ date, meldungen: {} })),
  fetchReservationen: vi.fn(async () => ({ reservationen: [{ id: 'r-1' }] })),
  fetchNachfassen: vi.fn(async () => ({ faelle: [{ id: 'f-1' }] })),
}))
vi.mock('../../api/admin/skills', () => ({
  getSkillMatrix: vi.fn(async () => ({ skills: [], cells: [] })),
  getAllProjectSkills: vi.fn(async () => ({ project_skills: [] })),
}))

import { getSkillMatrix } from '../../api/admin/skills'
import { useSkillPillen } from './useSkillPillen'
import { fetchEinsatzStaende, fetchNachfassen, fetchReservationen } from '../../api/serviceBegleitung'
import { useEinsatzStaende } from './useEinsatzStaende'
import { useTerminwahlPlanung } from './useTerminwahlPlanung'

const MINUTE = 60_000
let sichtbarkeit: DocumentVisibilityState = 'visible'

function setzeSichtbarkeit(wert: DocumentVisibilityState) {
  sichtbarkeit = wert
  document.dispatchEvent(new Event('visibilitychange', { bubbles: true }))
}

/** Zeit vorspulen und die angestossenen Promises auflösen lassen — die zweite Runde
 *  (10 ms, weit unter dem Takt) lässt die Benachrichtigung von TanStack durch, die
 *  selbst über `setTimeout(0)` läuft. */
async function vorspulen(ms: number) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms)
    await vi.advanceTimersByTimeAsync(10)
  })
}

beforeEach(() => {
  vi.useFakeTimers()
  vi.clearAllMocks()
  sichtbarkeit = 'visible'
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => sichtbarkeit })
})

afterEach(() => {
  vi.useRealTimers()
})

describe('useEinsatzStaende', () => {
  it('ruft ohne Werkzeug nie ab', async () => {
    const { result } = renderHook(() => useEinsatzStaende(false))
    await vorspulen(3 * MINUTE)
    expect(fetchEinsatzStaende).not.toHaveBeenCalled()
    expect(result.current).toBeNull()
  })

  it('lädt beim Einhängen und danach einmal je Minute', async () => {
    const { result } = renderHook(() => useEinsatzStaende(true))
    await vorspulen(0)
    expect(fetchEinsatzStaende).toHaveBeenCalledTimes(1)
    expect(result.current?.meldungen).toEqual({})
    await vorspulen(MINUTE)
    expect(fetchEinsatzStaende).toHaveBeenCalledTimes(2)
  })

  it('versteckter Tab: kein Request; beim Zurückkehren sofort einer', async () => {
    renderHook(() => useEinsatzStaende(true))
    await vorspulen(0)
    expect(fetchEinsatzStaende).toHaveBeenCalledTimes(1)
    setzeSichtbarkeit('hidden')
    await vorspulen(5 * MINUTE)
    expect(fetchEinsatzStaende).toHaveBeenCalledTimes(1)
    act(() => setzeSichtbarkeit('visible'))
    await vorspulen(0)
    expect(fetchEinsatzStaende).toHaveBeenCalledTimes(2)
  })

  it('offline: kein Request; wieder online wird nachgeholt', async () => {
    renderHook(() => useEinsatzStaende(true))
    await vorspulen(0)
    act(() => { window.dispatchEvent(new Event('offline')) })
    await vorspulen(5 * MINUTE)
    expect(fetchEinsatzStaende).toHaveBeenCalledTimes(1)
    act(() => { window.dispatchEvent(new Event('online')) })
    await vorspulen(0)
    expect(fetchEinsatzStaende).toHaveBeenCalledTimes(2)
  })

  it('ein Fehler lässt die Punkte stehen', async () => {
    const { result } = renderHook(() => useEinsatzStaende(true))
    await vorspulen(0)
    expect(result.current).not.toBeNull()
    vi.mocked(fetchEinsatzStaende).mockRejectedValueOnce(new Error('503'))
    await vorspulen(MINUTE)
    expect(fetchEinsatzStaende).toHaveBeenCalledTimes(2)
    expect(result.current?.meldungen).toEqual({})
  })
})

describe('useTerminwahlPlanung', () => {
  it('versteckter Tab: weder Reservationen noch Nachfass-Fälle', async () => {
    const { result } = renderHook(() => useTerminwahlPlanung(true, true))
    await vorspulen(0)
    expect(fetchReservationen).toHaveBeenCalledTimes(1)
    expect(fetchNachfassen).toHaveBeenCalledTimes(1)
    expect(result.current.reservationen).toHaveLength(1)
    expect(result.current.faelle).toHaveLength(1)
    setzeSichtbarkeit('hidden')
    await vorspulen(5 * MINUTE)
    expect(fetchReservationen).toHaveBeenCalledTimes(1)
    expect(fetchNachfassen).toHaveBeenCalledTimes(1)
  })

  it('ohne Fälle-Zähler nur die Reservationen; inaktiv gar nichts', async () => {
    const mitBoard = renderHook(() => useTerminwahlPlanung(true, false))
    await vorspulen(MINUTE)
    expect(fetchReservationen).toHaveBeenCalledTimes(2)
    expect(fetchNachfassen).not.toHaveBeenCalled()
    expect(mitBoard.result.current.faelle).toEqual([])
    mitBoard.unmount()
    vi.clearAllMocks()
    const aus = renderHook(() => useTerminwahlPlanung(false, false))
    await vorspulen(3 * MINUTE)
    expect(fetchReservationen).not.toHaveBeenCalled()
    expect(aus.result.current.reservationen).toEqual([])
  })

  it('scheitert eine Abfrage, behält die andere ihren Stand', async () => {
    const { result } = renderHook(() => useTerminwahlPlanung(true, true))
    await vorspulen(0)
    expect(result.current.faelle).toHaveLength(1)
    vi.mocked(fetchNachfassen).mockRejectedValueOnce(new Error('503'))
    vi.mocked(fetchReservationen).mockResolvedValueOnce({ reservationen: [] } as never)
    await vorspulen(MINUTE)
    expect(fetchReservationen).toHaveBeenCalledTimes(2)
    expect(fetchNachfassen).toHaveBeenCalledTimes(2)
    expect(result.current.reservationen).toEqual([])
    expect(result.current.faelle).toHaveLength(1)
  })
})

describe('useSkillPillen', () => {
  it('offline: kein Request im Takt; wieder online wird nachgeholt', async () => {
    renderHook(() => useSkillPillen({ pausiert: false }))
    await vorspulen(0)
    expect(getSkillMatrix).toHaveBeenCalledTimes(1)
    act(() => { window.dispatchEvent(new Event('offline')) })
    await vorspulen(5 * MINUTE)
    expect(getSkillMatrix).toHaveBeenCalledTimes(1)
    act(() => { window.dispatchEvent(new Event('online')) })
    await vorspulen(0)
    expect(getSkillMatrix).toHaveBeenCalledTimes(2)
  })

  it('im versteckten Tab geöffnet: erst beim Sichtbar-Werden ein Request', async () => {
    sichtbarkeit = 'hidden'
    renderHook(() => useSkillPillen({ pausiert: false }))
    await vorspulen(2 * MINUTE)
    expect(getSkillMatrix).not.toHaveBeenCalled()
    act(() => setzeSichtbarkeit('visible'))
    await vorspulen(0)
    expect(getSkillMatrix).toHaveBeenCalledTimes(1)
  })
})
