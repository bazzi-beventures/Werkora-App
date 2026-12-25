import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QuoteCreateForm } from '../QuoteCreateForm'
import { apiFetch, apiFormFetch } from '../../../../api/client'
import { PdfMeldungen } from './PdfMeldungen'
import { BALKEN_MAX_PCT, balkenPct } from './leseFortschritt'

// Fortschritt beim Einlesen einer Lieferanten-PDF (docs/specs/offerte-neu.md §10).
vi.mock('./useOffertenVorschau', () => ({
  useOffertenVorschau: () => ({ vorschau: undefined, rechnet: false, fehler: false, vorlaeufig: false }),
}))
vi.mock('../../../../api/client', () => ({
  apiFetch: vi.fn(),
  apiFormFetch: vi.fn(),
  apiUrl: (p: string) => p,
  ApiError: class ApiError extends Error {},
}))
vi.mock('../../../../api/auth', () => ({ getMe: vi.fn(async () => ({ feature_flags: {} })) }))
vi.mock('../../../../api/modules', () => ({ isFeatureEnabled: () => false }))

const LAEUFT = { uploading: true, datei: 'griesser.pdf', pdfError: '', fertig: '', onPick: () => {}, onManuell: () => {} }

const ERGEBNIS = {
  supplier: 'griesser', supplier_label: 'Griesser', supplier_id: null, project_ref: '', available_pricing_rules: [],
  products: [{
    name: 'Rolladen', description: '', quantity: 1, unit: 'Stk', ek_price: 100, positions: [],
    suggested_category: null, suggested_margin_factor: 1.3, suggested_vk_price: 130,
  }],
}

describe('Zeitschätzung', () => {
  afterEach(() => { vi.useRealTimers() })

  it('läuft nur vorwärts und nie bis zum Ende', () => {
    const werte = [0, 1, 5, 10, 20, 42, 600].map(balkenPct)
    expect(werte[0]).toBe(0)
    expect([...werte].sort((a, b) => a - b)).toEqual(werte)
    expect(Math.max(...werte)).toBeLessThanOrEqual(BALKEN_MAX_PCT)
  })

  it('sagt nach 20 Sekunden, dass es länger dauert', () => {
    vi.useFakeTimers()
    render(<PdfMeldungen pdf={LAEUFT} />)
    expect(screen.getByRole('status').textContent).toContain('rund 10 Sekunden')
    act(() => { vi.advanceTimersByTime(21_000) })
    expect(screen.getByRole('status').textContent).toContain('länger als üblich')
    expect(screen.getByText('21 s')).toBeTruthy()
  })
})

describe('Einlesen in der Offerten-Maske', () => {
  let antworte: (v: unknown) => void
  let scheitere: (e: Error) => void

  beforeEach(() => {
    localStorage.clear()
    vi.mocked(apiFetch).mockImplementation(async (path: string) => {
      if (path === '/pwa/admin/quote-skonto-defaults') return { pct: null, days: null }
      if (path === '/pwa/admin/quote-standard-notes') return { notes: '' }
      return []
    })
    vi.mocked(apiFormFetch).mockImplementation(() => new Promise((ok, nein) => { antworte = ok; scheitere = nein }))
  })

  async function ladeHoch() {
    const { container } = render(
      <QuoteCreateForm onDone={() => {}} onCancel={() => {}} lockedProjectName="Projekt A" lockedProjectId="p-1" />)
    const feld = container.querySelector<HTMLInputElement>('input[type="file"][accept=".pdf"]')!
    await userEvent.upload(feld, new File(['x'], 'griesser.pdf', { type: 'application/pdf' }))
  }
  const knopf = (name: string) => screen.getByRole('button', { name }) as HTMLButtonElement

  it('sperrt das Speichern, solange gelesen wird, und meldet am Ende die Übernahme', async () => {
    await ladeHoch()
    expect(screen.getByRole('progressbar')).toBeTruthy()
    expect(screen.getByText('«griesser.pdf» wird gelesen…')).toBeTruthy()
    expect(knopf('PDF wird gelesen…').disabled).toBe(true)
    expect(knopf('+ Mit Unter-Positionen').disabled).toBe(true)

    await act(async () => { antworte(ERGEBNIS) })
    expect(screen.queryByRole('progressbar')).toBeNull()
    expect(screen.getByText(/fertig gelesen/)).toBeTruthy()
    await userEvent.click(screen.getByRole('button', { name: /übernehmen/i }))
    expect(screen.getByText('«griesser.pdf» ist eingelesen — 1 Position übernommen.')).toBeTruthy()
    expect(knopf('Offerte erstellen').disabled).toBe(false)
  })

  it('gibt das Speichern nach einem Fehler wieder frei und zeigt den Grund', async () => {
    await ladeHoch()
    await act(async () => { scheitere(new Error('PDF-Extraktion fehlgeschlagen: Timeout')) })
    expect(screen.getByRole('alert').textContent).toContain('Timeout')
    expect(screen.queryByRole('progressbar')).toBeNull()
    expect(knopf('Offerte erstellen').disabled).toBe(false)
  })
})
