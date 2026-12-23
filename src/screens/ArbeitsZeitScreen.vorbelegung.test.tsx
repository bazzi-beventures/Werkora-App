import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import ArbeitsZeitScreen from './ArbeitsZeitScreen'
import { testNutzer } from '../test/nutzer'
import { getZeitTag } from '../api/chat'
import { queryClient } from '../shared/queryClient'

// WW-122: «Die Mitarbeiter wissen abends nicht mehr, wie sie am Morgen und am
// Mittag gestempelt haben.» Das Korrekturformular zeigt die Stempel des Tages
// und füllt die Felder damit vor.

vi.mock('../api/chat', () => ({
  zeitAction: vi.fn(),
  submitCorrectionRequest: vi.fn(),
  getCorrectionStatus: vi.fn(),
  getZeitTag: vi.fn(),
}))

const TAG = {
  date: '', sitzungen: 1,
  stempel: [
    { zeit: '07:02', art: 'ein' }, { zeit: '12:01', art: 'pause' },
    { zeit: '12:45', art: 'weiter' }, { zeit: '17:10', art: 'aus' },
  ],
  vorschlag: { clock_in: '07:02', clock_out: '17:10', break_minutes: 44 },
}

function openForm() {
  render(
    <ArbeitsZeitScreen
      user={testNutzer()}
      displayName="Kevin De Florian" role="user"
      onNavHome={() => {}} onNavProjekte={() => {}} onNavProfile={() => {}}
      onLoggedOut={() => {}} onOpenBericht={() => {}} onNavAbsenzen={() => {}}
    />
  )
  fireEvent.click(screen.getByText('Arbeitszeit korrigieren'))
}

const feld = (label: string) =>
  screen.getByText(label).parentElement!.querySelector('input') as HTMLInputElement

beforeEach(() => {
  queryClient.clear()
  vi.mocked(getZeitTag).mockReset()
  vi.mocked(getZeitTag).mockImplementation(async date => ({ ...TAG, date }) as never)
})

describe('ArbeitsZeitScreen — Korrektur mit den Stempeln des Tages', () => {
  it('zeigt die Stempel und füllt Ein-, Ausstempel und Pause vor', async () => {
    openForm()

    expect(await screen.findByText(/Bereits erfasst: 07:02 Ein · 12:01 Pause · 12:45 Weiter · 17:10 Aus/))
      .toBeInTheDocument()
    await waitFor(() => expect(feld('Einstempel').value).toBe('07:02'))
    expect(feld('Ausstempel').value).toBe('17:10')
    expect(feld('Pause (Min)').value).toBe('44')
  })

  it('lädt beim Datumswechsel den anderen Tag', async () => {
    openForm()
    await waitFor(() => expect(feld('Einstempel').value).toBe('07:02'))

    vi.mocked(getZeitTag).mockImplementation(async date => ({ date, sitzungen: 0, stempel: [], vorschlag: null }) as never)
    fireEvent.change(feld('Datum'), { target: { value: '2026-11-30' } })

    expect(await screen.findByText('An diesem Tag ist noch nichts gestempelt.')).toBeInTheDocument()
    await waitFor(() => expect(feld('Einstempel').value).toBe(''))
    expect(getZeitTag).toHaveBeenLastCalledWith('2026-11-30')
  })

  it('bleibt ohne Verbindung beim leeren Formular', async () => {
    vi.mocked(getZeitTag).mockRejectedValue(new Error('offline'))
    openForm()

    await waitFor(() => expect(getZeitTag).toHaveBeenCalled())
    expect(feld('Einstempel').value).toBe('')
    expect(screen.queryByText(/Bereits erfasst/)).not.toBeInTheDocument()
  })
})
