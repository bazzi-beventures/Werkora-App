import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { sperreQuoteLinks } from '../../../api/admin/quotes'
import { QuoteLinkSperre } from './QuoteLinkSperre'
import type { ProjectQuote } from './types'

vi.mock('../../../api/admin/quotes', () => ({ sperreQuoteLinks: vi.fn() }))

const offerte = (over: Partial<ProjectQuote> = {}): ProjectQuote => ({
  id: 7, parent_id: 7, version: 1, quote_number: 'OFF-2026-007', total_amount: 100, status: 'gesendet',
  created_at: '2026-12-01T08:00:00Z', customer_email: null, sent_at: '2026-12-02T08:00:00Z', ...over,
})
const knopf = () => screen.queryByRole('button', { name: 'Links sperren' })

describe('QuoteLinkSperre', () => {
  beforeEach(() => { vi.mocked(sperreQuoteLinks).mockReset() })

  it('fehlt, solange nichts versendet wurde', () => {
    render(<QuoteLinkSperre versionen={[offerte({ status: 'entwurf', sent_at: null })]} />)
    expect(knopf()).toBeNull()
  })

  it('steht am neuen Entwurf, wenn die frühere Version draussen ist', () => {
    render(<QuoteLinkSperre versionen={[offerte({ id: 8, version: 2, status: 'entwurf', sent_at: null }), offerte()]} />)
    expect(knopf()).toBeInTheDocument()
  })

  it('zeigt die Sperre, bis wieder versendet wird', () => {
    const { rerender } = render(<QuoteLinkSperre versionen={[offerte({ links_gesperrt_at: '2026-12-03T08:00:00Z' })]} />)
    expect(knopf()).toBeNull()
    expect(screen.getByText(/Links gesperrt/)).toBeInTheDocument()
    rerender(<QuoteLinkSperre versionen={[offerte({ links_gesperrt_at: '2026-12-03T08:00:00Z', sent_at: '2026-12-04T08:00:00Z' })]} />)
    expect(knopf()).toBeInTheDocument()
  })

  it('sperrt erst nach der Rückfrage', async () => {
    vi.mocked(sperreQuoteLinks).mockResolvedValue({ status: 'ok' })
    const onGesperrt = vi.fn()
    render(<QuoteLinkSperre versionen={[offerte()]} onGesperrt={onGesperrt} />)
    await userEvent.click(knopf()!)
    expect(sperreQuoteLinks).not.toHaveBeenCalled()
    await userEvent.click(screen.getAllByRole('button', { name: 'Links sperren' })[1])
    expect(sperreQuoteLinks).toHaveBeenCalledWith(7)
    expect(onGesperrt).toHaveBeenCalled()
  })

  it('bleibt bei einem Fehler offen und nennt ihn', async () => {
    vi.mocked(sperreQuoteLinks).mockRejectedValue(new Error('Datenbank nicht erreichbar'))
    const onGesperrt = vi.fn()
    render(<QuoteLinkSperre versionen={[offerte()]} onGesperrt={onGesperrt} />)
    await userEvent.click(knopf()!)
    await userEvent.click(screen.getAllByRole('button', { name: 'Links sperren' })[1])
    expect(await screen.findByText('Datenbank nicht erreichbar')).toBeInTheDocument()
    expect(onGesperrt).not.toHaveBeenCalled()
  })
})
