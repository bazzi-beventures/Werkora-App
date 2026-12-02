// @vitest-environment node
import { describe, expect, it } from 'vitest'
import {
  MAX_GERUESTFAECHER, addGeruestfaecher, formatGeruestfaecher,
  normalizeGeruestfach, parseGeruestfaecherInput,
} from './geruestfaecher'

describe('normalizeGeruestfach', () => {
  it.each([
    ['2C', '2C'], ['2c', '2c'], [' 2C ', '2C'], ['14', '14'], ['A', 'A'], ['12AB', '12AB'],
    ['Garage 1', 'Garage 1'], ['  Garage   Palette ', 'Garage Palette'], ['Hof/Süd', 'Hof/Süd'],
    ['2-C', '2-C'], ['x'.repeat(30), 'x'.repeat(30)],
  ])('%s → %s', (raw, expected) => {
    expect(normalizeGeruestfach(raw)).toBe(expected)
  })

  it.each(['', '   ', '-1', 'x'.repeat(31), 'Garage_1', 'Fach#3'])('lehnt «%s» ab', raw => {
    expect(normalizeGeruestfach(raw)).toBeNull()
  })
})

describe('parseGeruestfaecherInput', () => {
  it('zerlegt an Komma und Semikolon, nicht am Leerzeichen (WW-118)', () => {
    expect(parseGeruestfaecherInput('2C, Garage 1;Garage Palette')).toEqual({
      valid: ['2C', 'Garage 1', 'Garage Palette'], invalid: [],
    })
  })

  it('meldet Ungültiges, statt es zu verschlucken', () => {
    expect(parseGeruestfaecherInput('2C, Fach#3')).toEqual({ valid: ['2C'], invalid: ['Fach#3'] })
  })

  it('entfernt Duplikate ohne Rücksicht auf Gross-/Kleinschreibung', () => {
    expect(parseGeruestfaecherInput('Garage 1, GARAGE 1').valid).toEqual(['Garage 1'])
  })
})

describe('addGeruestfaecher', () => {
  it('hängt an, ohne Duplikate', () => {
    expect(addGeruestfaecher(['2C'], ['14', '2c'])).toEqual(['2C', '14'])
  })

  it('hält die Obergrenze', () => {
    const voll = Array.from({ length: MAX_GERUESTFAECHER }, (_, i) => String(i))
    expect(addGeruestfaecher(voll, ['99'])).toHaveLength(MAX_GERUESTFAECHER)
  })
})

describe('formatGeruestfaecher', () => {
  it('verbindet mit Mittelpunkt', () => {
    expect(formatGeruestfaecher(['2C', '14'])).toBe('2C · 14')
  })

  it('verträgt fehlende Werte (Alt-Snapshot offline)', () => {
    expect(formatGeruestfaecher(undefined)).toBe('')
    expect(formatGeruestfaecher(null)).toBe('')
  })
})
