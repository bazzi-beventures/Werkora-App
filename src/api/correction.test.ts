// @vitest-environment node
import { describe, it, expect } from 'vitest'
import {
  breakInputValue,
  correctionError,
  vorbelegen,
  correctionIncomplete,
  parseBreakMinutes,
  toMinutes,
} from './correction'

const form = (over: Partial<Parameters<typeof correctionError>[0]> = {}) => ({
  clock_in: '07:00', clock_out: '17:00', break_minutes: 30, reason: 'Vergessen', ...over,
})

describe('toMinutes', () => {
  it('rechnet HH:MM in Minuten seit Mitternacht', () => {
    expect(toMinutes('00:00')).toBe(0)
    expect(toMinutes('07:30')).toBe(450)
    expect(toMinutes('23:59')).toBe(1439)
  })

  it('gibt null für leere oder unlesbare Werte', () => {
    expect(toMinutes('')).toBeNull()
    expect(toMinutes('24:00')).toBeNull()
    expect(toMinutes('7:5')).toBeNull()
    expect(toMinutes('abc')).toBeNull()
  })
})

describe('parseBreakMinutes', () => {
  it('liest normale Eingaben', () => {
    expect(parseBreakMinutes('45')).toBe(45)
  })

  it('behandelt führende Nullen wie die Zahl selbst', () => {
    // Genau der Fall aus dem Feld: der Vorbelegungs-"0" im Feld blieb stehen
    // und der Monteur tippte "695" dahinter.
    expect(parseBreakMinutes('0695')).toBe(695)
  })

  it('macht aus leer/unlesbar/negativ eine 0 statt NaN', () => {
    expect(parseBreakMinutes('')).toBe(0)
    expect(parseBreakMinutes('   ')).toBe(0)
    expect(parseBreakMinutes('abc')).toBe(0)
    expect(parseBreakMinutes('-30')).toBe(0)
  })

  it('schneidet Nachkommastellen ab', () => {
    expect(parseBreakMinutes('30.7')).toBe(30)
  })
})

describe('breakInputValue', () => {
  it('zeigt 0 als leeres Feld — sonst entsteht beim Tippen "0695"', () => {
    expect(breakInputValue(0)).toBe('')
    expect(breakInputValue(30)).toBe('30')
  })
})

describe('correctionIncomplete', () => {
  it('meldet fehlende Pflichtfelder', () => {
    expect(correctionIncomplete(form())).toBe(false)
    expect(correctionIncomplete(form({ clock_in: '' }))).toBe(true)
    expect(correctionIncomplete(form({ clock_out: '' }))).toBe(true)
    expect(correctionIncomplete(form({ reason: '   ' }))).toBe(true)
  })
})

describe('correctionError', () => {
  it('lässt einen plausiblen Antrag durch', () => {
    expect(correctionError(form())).toBeNull()
    expect(correctionError(form({ break_minutes: 0 }))).toBeNull()
  })

  it('schweigt, solange die Zeiten noch nicht beide gesetzt sind', () => {
    expect(correctionError(form({ clock_in: '', break_minutes: 695 }))).toBeNull()
  })

  it('blockiert Ausstempel vor oder gleich Einstempel', () => {
    expect(correctionError(form({ clock_in: '17:00', clock_out: '07:00' }))).toMatch(/nach dem Einstempel/)
    expect(correctionError(form({ clock_in: '07:00', clock_out: '07:00' }))).toMatch(/nach dem Einstempel/)
  })

  it('blockiert eine Pause, die die Anwesenheit auffrisst', () => {
    // 07:00–18:02 = 662 Min Anwesenheit; 695 Min Pause ergäbe im Backend
    // still 0 Arbeitsminuten.
    expect(correctionError(form({ clock_out: '18:02', break_minutes: 695 }))).toMatch(/kürzer/)
    expect(correctionError(form({ clock_out: '18:02', break_minutes: 662 }))).toMatch(/kürzer/)
    expect(correctionError(form({ clock_out: '18:02', break_minutes: 661 }))).toBeNull()
  })
})

describe('vorbelegen (WW-122)', () => {
  const leer = { date: '2026-12-03', clock_in: '', clock_out: '', break_minutes: 0, reason: '' }
  const tag1 = { clock_in: '07:02', clock_out: '17:10', break_minutes: 44 }
  const tag2 = { clock_in: '06:30', clock_out: '16:00', break_minutes: 30 }

  it('füllt ein leeres Formular mit den Stempeln', () => {
    expect(vorbelegen(leer, tag1, null)).toEqual({ ...leer, ...tag1 })
  })

  it('ersetzt beim Tageswechsel die eigene Vorbefüllung', () => {
    expect(vorbelegen({ ...leer, ...tag1 }, tag2, tag1)).toEqual({ ...leer, ...tag2 })
  })

  it('lässt angefasste Zeiten stehen', () => {
    const getippt = { ...leer, ...tag1, clock_out: '18:00' }
    expect(vorbelegen(getippt, tag2, tag1)).toBe(getippt)
  })

  it('lässt die Vorbefüllung «Keine Pause gemacht» stehen', () => {
    const keinePause = { ...leer, ...tag1, break_minutes: 0, reason: 'Keine Pause gemacht' }
    expect(vorbelegen(keinePause, tag1, null)).toBe(keinePause)
  })

  it('leert die alte Vorbefüllung an einem Tag ohne Stempel', () => {
    expect(vorbelegen({ ...leer, ...tag1 }, null, tag1)).toEqual(leer)
  })

  it('behält den Grund', () => {
    expect(vorbelegen({ ...leer, reason: 'Vergessen' }, tag1, null).reason).toBe('Vergessen')
  })
})
