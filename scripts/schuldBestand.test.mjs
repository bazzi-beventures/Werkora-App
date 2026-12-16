// @vitest-environment node
import { describe, it, expect } from 'vitest'
import { pruefeListe, pruefeZaehlung } from './schuldBestand.mjs'

// Die Regel selbst, an erfundenen Zahlen — sonst merkt niemand, wenn ein
// Umbau sie stillschweigend alles durchwinken lässt.
describe('Frontend-Bestände (Ratchet)', () => {
  it('Zählung: mehr bricht, weniger verlangt Nachziehen', () => {
    const p = pruefeZaehlung(
      { 'neu.tsx': 1, 'gross.tsx': 3, 'gesunken.tsx': 1, 'gleich.tsx': 2 },
      { 'gross.tsx': 2, 'gesunken.tsx': 2, 'weg.tsx': 1, 'gleich.tsx': 2 },
      'Funktion(en)',
    ).join('\n')
    expect(p).toContain('neu.tsx: 1 Funktion(en), Bestand 0')
    expect(p).toContain('gross.tsx: 3 Funktion(en), Bestand 2')
    expect(p).toContain('gesunken.tsx: nur noch 1, Bestand 2 — auf 1 senken')
    expect(p).toContain('weg.tsx: nur noch 0, Bestand 1 — Eintrag streichen')
    expect(p).not.toContain('gleich.tsx')
  })

  it('Liste: neue Funde brechen, erledigte verlangen Streichen', () => {
    expect(pruefeListe(['a', 'b'], ['b', 'c'])).toEqual([
      'a — neu: entfernen statt in den Bestand aufnehmen',
      'c — steht im Bestand, ist aber erledigt: Eintrag streichen',
    ])
    expect(pruefeListe(['b'], ['b'])).toEqual([])
  })
})
