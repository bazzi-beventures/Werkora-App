import { describe, expect, it, vi } from 'vitest'
import { fatalerKartenFehler, kartenFehlerBehandeln } from './kartenFehler'

describe('fatalerKartenFehler', () => {
  it('Worker oder Stil vor dem Laden: fatal, mit Grund', () => {
    expect(fatalerKartenFehler({ error: { message: 'Worker failed to load.' } }, false)).toBe('Worker failed to load.')
    expect(fatalerKartenFehler({}, false)).toBe('unbekannter Fehler')
  })

  it('eine Kachel ist nie fatal, auch vor dem Laden', () => {
    expect(fatalerKartenFehler({ error: { message: 'AJAXError 503' }, sourceId: 'base', tile: {} }, false)).toBeNull()
    expect(fatalerKartenFehler({ error: { message: 'x' }, sourceId: 'base' }, false)).toBeNull()
  })

  it('nach dem Laden ist nichts mehr fatal', () => {
    expect(fatalerKartenFehler({ error: { message: 'x' } }, true)).toBeNull()
  })
})

describe('kartenFehlerBehandeln', () => {
  it('meldet nur fatale Fehler', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const err = vi.spyOn(console, 'error').mockImplementation(() => {})
    const melden = vi.fn()
    kartenFehlerBehandeln({ sourceId: 'base', tile: {} }, false, melden)
    expect(melden).not.toHaveBeenCalled()
    kartenFehlerBehandeln({ error: { message: 'Worker failed to load.' } }, false, melden)
    expect(melden).toHaveBeenCalledWith('Worker failed to load.')
    warn.mockRestore(); err.mockRestore()
  })
})
