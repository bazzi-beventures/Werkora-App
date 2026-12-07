/** Reiter «Was er kann» des KI-Assistenten: Beispielfragen führen in den Chat. */
import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import FaehigkeitenTab from './FaehigkeitenTab'

describe('FaehigkeitenTab', () => {
  it('zeigt jede Fähigkeit als Kachel', () => {
    render(<FaehigkeitenTab onFrage={vi.fn()} onPflege={vi.fn()} />)
    for (const t of ['Mails beantworten', 'Projekte nachschlagen', 'Doppelte Projekte zusammenführen', 'Veraltetes aufräumen']) {
      expect(screen.getByRole('heading', { name: t })).toBeTruthy()
    }
    expect(screen.getByText(/Sendet keine Mails/)).toBeTruthy()
  })

  it('übernimmt eine Beispielfrage und führt zur Datenpflege', async () => {
    const onFrage = vi.fn()
    const onPflege = vi.fn()
    render(<FaehigkeitenTab onFrage={onFrage} onPflege={onPflege} />)
    await userEvent.click(screen.getByRole('button', { name: '«Gibt es doppelt angelegte Projekte?»' }))
    expect(onFrage).toHaveBeenCalledWith('Gibt es doppelt angelegte Projekte?')
    await userEvent.click(screen.getAllByRole('button', { name: 'Liste ansehen' })[0])
    expect(onPflege).toHaveBeenCalled()
  })
})
