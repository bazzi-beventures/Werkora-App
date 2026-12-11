import { describe, expect, it } from 'vitest'
import { aufhellen } from './feuerwerk'
import { FLUG_S, schlittenBahn } from './schlitten'
import { szeneHeute } from './useFesttagsSzene'

// Spec docs/specs/eastereggs.md §8.1 — Schlitten und Feuerwerk.

describe('Festtags-Szenen', () => {
  it('fliegt den Schlitten von links ausserhalb nach rechts ausserhalb, oben im Bild', () => {
    const start = schlittenBahn(0, 1200, 800, 200)
    const ende = schlittenBahn(FLUG_S, 1200, 800, 200)
    expect(start.x).toBe(-200)
    expect(ende.x).toBe(1400)
    for (let t = 0; t <= FLUG_S; t += 0.5) {
      const { y } = schlittenBahn(t, 1200, 800, 200)
      expect(y).toBeGreaterThan(0)
      expect(y).toBeLessThan(800 * 0.35)
    }
  })

  it('hellt die Logofarbe für den Nachthimmel auf', () => {
    expect(aufhellen('#3081ab', 0)).toBe('#3081ab')
    expect(aufhellen('#3081ab', 1)).toBe('#ffffff')
    expect(aufhellen('#000000', 0.5)).toBe('#808080')
  })

  it('wählt die Szene nach Festtag und Schalter', () => {
    expect(szeneHeute(new Date(2026, 11, 24), true, true)).toBe('schlitten')
    expect(szeneHeute(new Date(2026, 11, 24), false, true)).toBeNull()
    expect(szeneHeute(new Date(2026, 11, 31), true, true)).toBe('feuerwerk')
    expect(szeneHeute(new Date(2027, 0, 1), true, false)).toBeNull()
    expect(szeneHeute(new Date(2026, 11, 20), true, true)).toBeNull()
  })
})
