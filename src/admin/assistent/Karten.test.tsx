/**
 * Karten des Büro-Assistenten — docs/specs/buero-assistent-chat.md §6.3.
 * Gemockt ist, was ans Netz geht.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { Nachricht } from '../../api/assistent'

const aendereEntwurf = vi.fn()
vi.mock('../../api/assistent', () => ({
  aendereEntwurf: (...a: unknown[]) => aendereEntwurf(...a),
}))

import { EntwurfKarte, FundstellenKarte, RueckfrageKarte } from './Karten'

const ENTWURF: Nachricht = {
  id: 'n-e', rolle: 'assistent', art: 'entwurf', text: '', created_at: '2026-12-06T07:00:00Z',
  daten: {
    an: 'keller@example.ch', an_herkunft: 'aus der Mail gelesen', betreff: 'AW: Storen', text: 'Grüezi Frau Keller',
    quellen: [{ typ: 'projekt', id: 'p-1', titel: 'Seeweg 4' }], hinweise: ['Wochentag «Donnerstag» steht in keiner Quelle — bitte prüfen.'],
    erledigt: false,
  },
}

beforeEach(() => {
  aendereEntwurf.mockReset().mockImplementation(async (_id: string, a: { erledigt?: boolean }) => ({
    ...ENTWURF, daten: { ...ENTWURF.daten, ...a },
  }))
})

describe('Karten', () => {
  it('Fundstelle springt in die Maske', async () => {
    const onNav = vi.fn()
    render(<FundstellenKarte onNav={onNav} nachricht={{ ...ENTWURF, art: 'fundstellen', daten: {
      treffer: [{ typ: 'kunde', id: 'k-1', titel: 'Keller Eva' }] } }} />)
    await userEvent.click(screen.getByRole('button', { name: 'Keller Eva' }))
    expect(onNav).toHaveBeenCalledWith('customers', 'k-1')
  })

  it('Rückfrage: Knopf schickt die Option', async () => {
    const onWahl = vi.fn()
    render(<RueckfrageKarte disabled={false} onWahl={onWahl}
                            nachricht={{ ...ENTWURF, art: 'rueckfrage', text: 'Welches Projekt?', daten: { optionen: ['Seeweg', 'Bahnhofstr.'] } }} />)
    await userEvent.click(screen.getByRole('button', { name: 'Bahnhofstr.' }))
    expect(onWahl).toHaveBeenCalledWith('Bahnhofstr.')
  })

  it('Entwurf zeigt Empfänger, Hinweis und mailto — sendet nichts', async () => {
    const onGeaendert = vi.fn()
    render(<EntwurfKarte nachricht={ENTWURF} onNav={vi.fn()} onWeiter={vi.fn()} onGeaendert={onGeaendert} />)
    expect(screen.getByText('keller@example.ch')).toBeTruthy()
    expect(screen.getByText(/Donnerstag/)).toBeTruthy()
    const link = screen.getByRole('link', { name: 'Im Mailprogramm öffnen' })
    expect(link.getAttribute('href')).toMatch(/^mailto:keller%40example\.ch\?/)
    await userEvent.click(screen.getByRole('button', { name: 'Erledigt' }))
    expect(aendereEntwurf).toHaveBeenCalledWith('n-e', { erledigt: true })
    expect(onGeaendert).toHaveBeenCalled()
  })

  it('«Kürzer» ist eine neue Frage', async () => {
    const onWeiter = vi.fn()
    render(<EntwurfKarte nachricht={ENTWURF} onNav={vi.fn()} onWeiter={onWeiter} onGeaendert={vi.fn()} />)
    await userEvent.click(screen.getByRole('button', { name: 'Kürzer' }))
    expect(onWeiter).toHaveBeenCalledWith('Bitte kürzer.')
  })

  it('ohne belegten Empfänger kein mailto', () => {
    render(<EntwurfKarte nachricht={{ ...ENTWURF, daten: { ...ENTWURF.daten, an: null } }}
                         onNav={vi.fn()} onWeiter={vi.fn()} onGeaendert={vi.fn()} />)
    expect(screen.queryByRole('link', { name: 'Im Mailprogramm öffnen' })).toBeNull()
  })
})
