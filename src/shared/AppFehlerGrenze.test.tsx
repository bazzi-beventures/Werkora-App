/**
 * Fehlergrenze der App (Fall «weisse Seite nach dem Aufwachen»): statt Weiss
 * ein Hinweis mit «Neu laden», Meldung ans error_log, und bei einer fehlenden
 * Datei einer alten Version genau EIN automatisches Neuladen.
 */
import { render, screen } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

const melde = vi.fn()
vi.mock('../api/clientFehler', () => ({ meldeClientFehler: (...a: unknown[]) => melde(...a) }))
const neuladen = vi.fn(() => false)
vi.mock('./chunkFehler', async (orig) => ({
  ...(await orig<typeof import('./chunkFehler')>()),
  chunkFehlerNeuladen: () => neuladen(),
}))

import AppFehlerGrenze from './AppFehlerGrenze'
import { autoNeuladenErlaubt, istChunkLadefehler, NEULADEN_SPERRE_MS } from './chunkFehler'

function Kaputt({ fehler }: { fehler: Error }): never {
  throw fehler
}

describe('AppFehlerGrenze', () => {
  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    melde.mockClear()
    neuladen.mockReset().mockReturnValue(false)
  })
  afterEach(() => vi.restoreAllMocks())

  it('zeigt bei einem Absturz einen Hinweis mit «Neu laden» statt einer leeren Seite', () => {
    render(<AppFehlerGrenze bereich="app" app="pwa"><Kaputt fehler={new Error('t.map is not a function')} /></AppFehlerGrenze>)
    expect(screen.getByRole('alert')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Neu laden' })).toBeTruthy()
    expect(melde).toHaveBeenCalledWith(expect.any(Error), 'render', 'pwa', undefined)
    expect(neuladen).not.toHaveBeenCalled()
  })

  it('lädt bei einer fehlenden Datei einer alten Version von selbst neu', () => {
    neuladen.mockReturnValue(true)
    const fehler = new TypeError('Failed to fetch dynamically imported module: https://app.werkora.ch/assets/KundenScreen-abc.js')
    render(<AppFehlerGrenze bereich="screen" app="admin" screen="kunden"><Kaputt fehler={fehler} /></AppFehlerGrenze>)
    expect(neuladen).toHaveBeenCalledTimes(1)
    expect(melde).toHaveBeenCalledWith(fehler, 'chunk', 'admin', 'kunden')
    expect(screen.getByText('Werkora lädt neu…')).toBeTruthy()
  })

  it('zeigt den Knopf, wenn das Neuladen gesperrt ist (keine Schleife)', () => {
    const fehler = new TypeError('Failed to fetch dynamically imported module: x.js')
    render(<AppFehlerGrenze bereich="app" app="pwa"><Kaputt fehler={fehler} /></AppFehlerGrenze>)
    expect(screen.getByText('Es gibt eine neue Version von Werkora')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Neu laden' })).toBeTruthy()
  })
})

describe('chunkFehler', () => {
  it('erkennt die Ladefehler der Browser, nicht aber Code-Fehler', () => {
    expect(istChunkLadefehler(new TypeError('Failed to fetch dynamically imported module: a.js'))).toBe(true)
    expect(istChunkLadefehler(new TypeError('error loading dynamically imported module: a.js'))).toBe(true)
    expect(istChunkLadefehler(new TypeError('Importing a module script failed.'))).toBe(true)
    expect(istChunkLadefehler(new Error('Unable to preload CSS for /assets/a.css'))).toBe(true)
    expect(istChunkLadefehler(new Error('t.map is not a function'))).toBe(false)
    expect(istChunkLadefehler(null)).toBe(false)
  })

  it('lädt nur einmal je Minute, nur online und nie mit Ungespeichertem', () => {
    const t = 1_000_000
    expect(autoNeuladenErlaubt(t, null, true, true)).toBe(true)
    expect(autoNeuladenErlaubt(t, t - 1000, true, true)).toBe(false)
    expect(autoNeuladenErlaubt(t, t - NEULADEN_SPERRE_MS, true, true)).toBe(true)
    expect(autoNeuladenErlaubt(t, null, false, true)).toBe(false)
    expect(autoNeuladenErlaubt(t, null, true, false)).toBe(false)
  })
})
