import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  KONTO_HEADER, _zuruecksetzen, erwartetesKonto, kontoHeader, meldeKontoWechsel, merkeKonto,
  vergissKonto,
} from './sitzungsKonto'

// Vorfall Staging 04.12.2026: zwei Mandanten in einem Browser, das Cookie gehört
// dem zuletzt angemeldeten Konto — der andere Tab schrieb in den falschen Mandanten.

describe('sitzungsKonto', () => {
  beforeEach(() => _zuruecksetzen())
  afterEach(() => vi.restoreAllMocks())

  it('schickt nichts, solange der Server die Prüfung nicht meldet (Deploy-Reihenfolge, CORS)', () => {
    merkeKonto('u-1', false)
    expect(erwartetesKonto()).toBeNull()
    expect(kontoHeader('/pwa/admin/quotes')).toEqual({})
  })

  it('schickt das Konto aus /pwa/me mit — nur nicht an die Anmelde-Routen', () => {
    merkeKonto('u-1', true)
    expect(kontoHeader('/pwa/admin/quotes')).toEqual({ [KONTO_HEADER]: 'u-1' })
    expect(kontoHeader('/pwa/auth/login-password')).toEqual({})
    vergissKonto()
    expect(kontoHeader('/pwa/admin/quotes')).toEqual({})
  })

  it('409 konto_gewechselt: Hinweis und neu laden, genau einmal', () => {
    const alert = vi.spyOn(window, 'alert').mockImplementation(() => {})
    const reload = vi.fn()
    vi.spyOn(window, 'location', 'get').mockReturnValue({ ...window.location, reload })
    meldeKontoWechsel(409, 'konto_gewechselt', 'Anderes Konto')
    meldeKontoWechsel(409, 'konto_gewechselt', 'Anderes Konto')
    expect(alert).toHaveBeenCalledTimes(1)
    expect(alert).toHaveBeenCalledWith('Anderes Konto')
    expect(reload).toHaveBeenCalledTimes(1)
  })

  it('andere Fehler lösen nichts aus', () => {
    const alert = vi.spyOn(window, 'alert').mockImplementation(() => {})
    meldeKontoWechsel(409, 'absence_conflict')
    meldeKontoWechsel(401, undefined)
    expect(alert).not.toHaveBeenCalled()
  })

  it('Anmeldung in einem anderen Tab: fragt sofort beim Server nach', () => {
    const pruefe = vi.fn()
    merkeKonto('u-1', true, pruefe)
    window.dispatchEvent(new StorageEvent('storage', { key: 'tenantSlug_staging', oldValue: 'steiner', newValue: 'gehlhaar_test' }))
    window.dispatchEvent(new StorageEvent('storage', { key: 'schedulingConfig', oldValue: 'a', newValue: 'b' }))
    expect(pruefe).toHaveBeenCalledTimes(1)
  })
})
