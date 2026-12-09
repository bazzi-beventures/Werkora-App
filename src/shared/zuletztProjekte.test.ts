import { beforeEach, describe, expect, it } from 'vitest'
import { schreibeZuletzt, zuletztFuerSupport, type ZuletztEintrag } from './zuletztProjekte'

const e = (id: string): ZuletztEintrag => ({
  id, name: `Projekt ${id}`, nummer: `P-${id}`, kunde: 'Müller AG', at: '2026-12-09T15:00:00Z',
})

describe('zuletztFuerSupport', () => {
  beforeEach(() => localStorage.clear())

  it('liefert die obersten fünf des Kontos, ohne Kunde', () => {
    schreibeZuletzt('u1', ['a', 'b', 'c', 'd', 'e', 'f', 'g'].map(e))
    const out = zuletztFuerSupport('u1')
    expect(out.map(p => p.id)).toEqual(['a', 'b', 'c', 'd', 'e'])
    expect(out[0]).toEqual({ id: 'a', name: 'Projekt a', nummer: 'P-a', at: '2026-12-09T15:00:00Z' })
    expect(JSON.stringify(out)).not.toContain('Müller')
  })

  it('ist leer ohne Konto oder ohne Liste', () => {
    schreibeZuletzt('u1', [e('a')])
    expect(zuletztFuerSupport(null)).toEqual([])
    expect(zuletztFuerSupport('u2')).toEqual([])
  })
})
