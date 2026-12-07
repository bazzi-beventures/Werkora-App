import { beforeEach, describe, expect, it } from 'vitest'
import { leseZuletzt, merke, schreibeZuletzt, zeitpunktText, ZULETZT_MAX, type ZuletztEintrag } from './zuletztGeoeffnet'

const e = (id: string, at = '2026-12-07T10:00:00Z'): ZuletztEintrag => ({ id, name: `Projekt ${id}`, nummer: null, kunde: null, at })

describe('merke', () => {
  it('stellt das geöffnete Projekt nach vorne', () => {
    expect(merke([e('a'), e('b')], e('c')).map(x => x.id)).toEqual(['c', 'a', 'b'])
  })

  it('führt ein Projekt nur einmal und nimmt den neuen Zeitpunkt', () => {
    const neu = merke([e('a'), e('b')], e('b', '2026-12-07T12:00:00Z'))
    expect(neu.map(x => x.id)).toEqual(['b', 'a'])
    expect(neu[0].at).toBe('2026-12-07T12:00:00Z')
  })

  it('merkt sich höchstens 30 Projekte', () => {
    let liste: ZuletztEintrag[] = []
    for (let i = 0; i < 40; i++) liste = merke(liste, e(String(i)))
    expect(liste).toHaveLength(ZULETZT_MAX)
    expect(liste[0].id).toBe('39')
    expect(liste[ZULETZT_MAX - 1].id).toBe('10')
  })
})

describe('Speicher je Konto', () => {
  beforeEach(() => localStorage.clear())

  it('trennt die Konten', () => {
    schreibeZuletzt('u1', [e('a')])
    expect(leseZuletzt('u1').map(x => x.id)).toEqual(['a'])
    expect(leseZuletzt('u2')).toEqual([])
    expect(leseZuletzt(null)).toEqual([])
  })

  it('übersteht kaputte Werte', () => {
    localStorage.setItem('zuletzt-projekte:u1', '{kaputt')
    expect(leseZuletzt('u1')).toEqual([])
    localStorage.setItem('zuletzt-projekte:u1', JSON.stringify([{ id: 1 }, e('a')]))
    expect(leseZuletzt('u1').map(x => x.id)).toEqual(['a'])
  })
})

describe('zeitpunktText', () => {
  const now = new Date(2026, 11, 7, 17, 0)
  it('heute und gestern mit Uhrzeit, sonst mit Datum', () => {
    expect(zeitpunktText(new Date(2026, 11, 7, 16, 28).toISOString(), now)).toBe('heute, 16:28')
    expect(zeitpunktText(new Date(2026, 11, 6, 9, 5).toISOString(), now)).toBe('gestern, 09:05')
    expect(zeitpunktText(new Date(2026, 11, 1, 14, 2).toISOString(), now)).toBe('01.12.2026, 14:02')
  })
})
