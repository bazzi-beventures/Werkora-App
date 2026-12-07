// @vitest-environment node
import { describe, it, expect } from 'vitest'
import { presetFrom, presetTo } from './zeitraum'

// Testlauf auf Europe/Zurich (vite.config.ts) — genau dort fiel der Fehler an.
describe('Zeitraum-Vorwahl der Kennzahlen', () => {
  const jetzt = new Date(2026, 11, 6, 10, 0)

  it('«Letzter Monat» ist der ganze Vormonat', () => {
    // Vorher 2026-10-31 bis 2026-11-29 (lokale Mitternacht, nach UTC umgerechnet).
    expect(presetFrom('month', jetzt)).toBe('2026-11-01')
    expect(presetTo('month', jetzt)).toBe('2026-11-30')
  })

  it('«Letzter Monat» im Januar greift ins Vorjahr', () => {
    const januar = new Date(2027, 0, 15)
    expect(presetFrom('month', januar)).toBe('2026-12-01')
    expect(presetTo('month', januar)).toBe('2026-12-31')
  })

  it('«Letzte 3 Monate» zählt vom lokalen Heute, auch kurz nach Mitternacht', () => {
    expect(presetFrom('3months', jetzt)).toBe('2026-09-06')
    expect(presetFrom('3months', new Date(2026, 11, 6, 0, 30))).toBe('2026-09-06')
    expect(presetTo('3months', jetzt)).toBeNull()
  })

  it('«Dieses Jahr» beginnt am 1. Januar, «Alles» und «Eigener Zeitraum» setzen nichts', () => {
    expect(presetFrom('year', jetzt)).toBe('2026-01-01')
    expect(presetTo('year', jetzt)).toBeNull()
    expect(presetFrom('all', jetzt)).toBeNull()
    expect(presetFrom('custom', jetzt)).toBeNull()
    expect(presetTo('custom', jetzt)).toBeNull()
  })
})
