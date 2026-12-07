// @vitest-environment node
import { describe, it, expect } from 'vitest'
import { recomputeNextDue } from './projectForm'

// Testlauf auf Europe/Zurich (vite.config.ts).
describe('recomputeNextDue — nächster Wartungstermin', () => {
  it('bleibt von Winter- nach Sommerzeit auf demselben Tag', () => {
    // Vorher 2026-07-14: UTC-Mitternacht geparst, lokal weitergerechnet, in UTC
    // ausgegeben — über den Zeitumstellungs-Sprung ein Tag zu früh.
    expect(recomputeNextDue('2026-01-15', '6')).toBe('2026-07-15')
    expect(recomputeNextDue('2026-03-01', '1')).toBe('2026-04-01')
  })

  it('bleibt von Sommer- nach Winterzeit und innerhalb einer Zeit auf dem Tag', () => {
    expect(recomputeNextDue('2026-07-15', '6')).toBe('2027-01-15')
    expect(recomputeNextDue('2026-05-10', '2')).toBe('2026-07-10')
    expect(recomputeNextDue('2026-11-20', '12')).toBe('2027-11-20')
  })

  it('bleibt leer, solange Datum oder Intervall fehlt oder unbrauchbar ist', () => {
    expect(recomputeNextDue('', '6')).toBe('')
    expect(recomputeNextDue('2026-01-15', '')).toBe('')
    expect(recomputeNextDue('2026-01-15', '0')).toBe('')
    expect(recomputeNextDue('kein-datum', '6')).toBe('')
  })
})
