// @vitest-environment node
import { describe, expect, it } from 'vitest'
import {
  formatDateRange, formatTimeRange, gruppiereNachTag, namensZaehler, OHNE_TERMIN,
} from './projektFormat'

// Anzeige-Regeln der Projekt-Ansicht der Monteur-App (aus ProjekteScreen.tsx gezogen,
// tech-schulden-2026-12.md §6 Charge U Punkt 3).

describe('formatDateRange', () => {
  it('zeigt einen Tag einmal, mehrere Tage als Spanne, ohne Start nichts', () => {
    expect(formatDateRange({ start_date: '2026-12-06', end_date: null })).toBe('06.12.2026')
    expect(formatDateRange({ start_date: '2026-12-06', end_date: '2026-12-06' })).toBe('06.12.2026')
    expect(formatDateRange({ start_date: '2026-12-06', end_date: '2026-12-08' })).toBe('06.12.2026 – 08.12.2026')
    expect(formatDateRange({ start_date: null, end_date: '2026-12-08' })).toBe('')
  })
})

describe('formatTimeRange', () => {
  it('kürzt auf Stunden und Minuten', () => {
    expect(formatTimeRange({ start_time: '07:30:00', end_time: '16:00:00' })).toBe('07:30–16:00')
  })

  it('mehrtägig: Start am ersten, Ende am letzten Tag (WW-92)', () => {
    expect(formatTimeRange({
      start_date: '2026-12-06', end_date: '2026-12-08', start_time: '07:30:00', end_time: '12:00:00',
    })).toBe('ab 07:30 · bis 12:00')
  })

  it('mit nur einer Zeit diese, ohne Zeit nichts', () => {
    expect(formatTimeRange({ start_time: '07:30', end_time: null })).toBe('07:30')
    expect(formatTimeRange({ start_time: null, end_time: '16:00' })).toBe('16:00')
    expect(formatTimeRange({ start_time: null, end_time: null })).toBe('')
  })
})

describe('gruppiereNachTag', () => {
  const p = (name: string, start_date: string | null, start_time: string | null = null) =>
    ({ name, start_date, start_time })

  it('neuester Tag zuerst, «Ohne Termin» am Ende, im Tag nach Startzeit', () => {
    const gruppen = gruppiereNachTag([
      p('ohne', null), p('alt', '2026-12-01'), p('spät', '2026-12-06', '14:00'), p('früh', '2026-12-06', '07:00'),
    ])
    expect(gruppen.map(([tag]) => tag)).toEqual(['2026-12-06', '2026-12-01', OHNE_TERMIN])
    expect(gruppen[0][1].map(x => x.name)).toEqual(['früh', 'spät'])
  })

  it('mutiert die Eingabe nicht', () => {
    const liste = [p('b', '2026-12-01'), p('a', '2026-12-06')]
    gruppiereNachTag(liste)
    expect(liste.map(x => x.name)).toEqual(['b', 'a'])
  })
})

describe('namensZaehler', () => {
  it('zählt doppelte Namen', () => {
    const n = namensZaehler([{ name: 'Haus' }, { name: 'Haus' }, { name: 'Bad' }])
    expect(n.get('Haus')).toBe(2)
    expect(n.get('Bad')).toBe(1)
  })
})
