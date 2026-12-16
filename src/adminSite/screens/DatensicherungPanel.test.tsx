import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import { DatensicherungAnsicht } from './DatensicherungPanel'
import { laufText } from './datensicherungLage'
import type { DatensicherungBetrieb, DatensicherungLage } from '../../api/serviceHealth'

function betrieb(over: Partial<DatensicherungBetrieb> = {}): DatensicherungBetrieb {
  return {
    slug: 'gehlhaar', modul: true, wartend: 0, fremde_pfade: 0, ampel: 'gruen',
    letztes_vollbackup_abgeholt: '2026-12-15T09:00:00+00:00',
    letzter_lauf: {
      status: 'ready', scope: 'full', created_at: '2026-12-15T08:00:00+00:00', ready_at: null,
      duration_s: 600, total_bytes: 12.3 * 1024 * 1024, missing_count: 3, skipped_count: 0,
    },
    ...over,
  }
}

describe('DatensicherungAnsicht', () => {
  it('zeigt Ampel und Betrieb', () => {
    const data: DatensicherungLage = { status: 'ok', ampel: 'gelb', mandanten: [betrieb({ ampel: 'gelb' })] }
    render(<DatensicherungAnsicht data={data} />)
    expect(screen.getByTestId('datensicherung-ampel').dataset.ampel).toBe('gelb')
    expect(screen.getByText('gehlhaar')).toBeTruthy()
    expect(screen.getByText('2026-12-15')).toBeTruthy()
  })

  it('nicht lesbar ist kein grün', () => {
    render(<DatensicherungAnsicht data={{ status: 'nicht_lesbar' }} />)
    expect(screen.getByText('Datensicherung nicht lesbar.')).toBeTruthy()
  })
})

describe('laufText', () => {
  it('fasst den letzten Lauf zusammen', () => {
    expect(laufText(betrieb())).toBe('bereit · 2026-12-15 · 12.3 MB · 10 min · 3 fehlten')
    expect(laufText(betrieb({ letzter_lauf: null }))).toBe('noch kein Lauf')
  })
})
