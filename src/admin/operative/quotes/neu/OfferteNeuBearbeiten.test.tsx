import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QuoteEditForm } from '../QuoteEditForm'
import { apiFetch } from '../../../../api/client'
import type { QuotePreview } from '../../../../api/admin/quotes'
import type { QuoteDetail } from '../quoteTypes'

// Bearbeiten in der Maske «Offerte neu» (docs/specs/offerte-neu.md §7).
// Vorher fiel ein Beta-Tester beim Öffnen einer bestehenden Offerte in die alte Maske
// zurück. Jetzt: dieselbe Gliederung, gerechnet über die Bearbeiten-Vorschau, und
// gespeichert wird dasselbe PATCH wie mit der alten Maske.
vi.mock('../../../../api/client', () => ({
  apiFetch: vi.fn(),
  apiFormFetch: vi.fn(async () => ({})),
  apiUrl: (p: string) => p,
  ApiError: class ApiError extends Error {},
}))
vi.mock('../../../../api/auth', () => ({ getMe: vi.fn(async () => ({ feature_flags: {} })) }))
vi.mock('../../../../api/modules', () => ({ isFeatureEnabled: () => false }))

const mockFetch = vi.mocked(apiFetch)

const VORSCHAU: QuotePreview = {
  arbeit: { summe: 380, rabatt_pct: 0, rabatt_betrag: 0, rabatt_herkunft: 'keiner' },
  waren: { summe: 1500, rabatt_pct: 0, rabatt_betrag: 0, rabatt_herkunft: 'keiner' },
  pauschalen: { summe: 60, fahrspesen: 60 },
  netto: 1940,
  mwst: 157.15,
  total: 2097.15,
  fixpreis: null,
  projekt_rabatt: { lohn_pct: 0, waren_pct: 0 },
  katalog_preise: [],
  marge: { ek: 0, vk_nach_rabatt: 0, rohertrag: 0, prozent: null, zeilen_ohne_ek: 1 },
  endziffern_aufrundung: false,
}

function quote(over: Partial<QuoteDetail> = {}): QuoteDetail {
  return {
    id: 7,
    quote_number: 'OF-2600100-1',
    project_name: 'Storenmontage Müller',
    project_id: 'p-1',
    customer_id: 'c-1',
    customer_name: 'Müller GmbH',
    labor_items: [{ description: 'Montage', quantity: 4, unit: 'h', unit_price: 95, total_price: 380 }],
    material_items: [{ description: 'Storenpanzer', quantity: 2, unit: 'Stk', unit_price: 750, total_price: 1500 }],
    travel_items: [{ description: 'Fahrtpauschale', total_price: 60 }],
    extra_product_items: [],
    extra_charge_items: [],
    installation_items: [],
    special_items: [],
    labor_discount_pct: 0,
    material_discount_pct: 0,
    skonto_pct: null,
    skonto_days: null,
    fixed_price: null,
    notes: '',
    product_description: '',
    ...over,
  }
}

function vorschauAufrufe() {
  return mockFetch.mock.calls.filter(c => c[0] === '/pwa/admin/quotes/7/preview')
}

describe('Offerte neu — Bearbeiten', () => {
  beforeEach(() => {
    localStorage.clear()
    mockFetch.mockReset()
    mockFetch.mockImplementation(async (path: string) => {
      if (path === '/pwa/admin/quotes/7/preview') return VORSCHAU
      if (path === '/pwa/admin/quotes/7') return { status: 'ok', total_amount: 2097.15, fixed_price_missed: false }
      return []
    })
  })

  it('öffnet eine bestehende Offerte in der neuen Maske, mit ihren Zeilen', async () => {
    render(<QuoteEditForm quote={quote()} onDone={() => {}} onCancel={() => {}} />)

    const arbeit = await screen.findByRole('region', { name: 'Arbeit' })
    expect((within(arbeit).getByLabelText('Stunden') as HTMLInputElement).value).toBe('4')
    expect((within(arbeit).getByLabelText('Ansatz/h') as HTMLInputElement).value).toBe('95')
    // Die gespeicherte Funktion bleibt gewählt, auch ohne Eintrag unter Personal.
    expect((within(arbeit).getByLabelText('Funktion') as HTMLSelectElement).value).toBe('Montage')

    const waren = screen.getByRole('region', { name: 'Waren' })
    expect(within(waren).getByDisplayValue('Storenpanzer')).toBeTruthy()
    expect(within(waren).getByText('Material')).toBeTruthy()

    const pauschalen = screen.getByRole('region', { name: 'Pauschalen und Spesen' })
    expect(within(pauschalen).getByDisplayValue('Fahrtpauschale')).toBeTruthy()

    // Alte Maske ist weg: kein «Rabatte»-Fieldset unten.
    expect(screen.queryByText('Materialpositionen')).toBeNull()
  })

  it('rechnet über die Bearbeiten-Vorschau und zeigt deren Total', async () => {
    render(<QuoteEditForm quote={quote()} onDone={() => {}} onCancel={() => {}} />)

    await waitFor(() => expect(vorschauAufrufe().length).toBeGreaterThan(0))
    const body = JSON.parse(String((vorschauAufrufe()[0][1] as RequestInit).body))
    expect(body.material_items[0]).toMatchObject({ description: 'Storenpanzer', quantity: 2, unit_price: 750 })
    expect(body.travel_items).toEqual([{ description: 'Fahrtpauschale', total_price: 60 }])
    // Texte und Kunde gehen nicht in die Rechnung — sie ändern keine Zahl.
    expect(body).not.toHaveProperty('notes')
    expect(body).not.toHaveProperty('customer_id')

    const kalkulation = await screen.findByRole('region', { name: 'Kalkulation' })
    await waitFor(() => expect(within(kalkulation).getAllByText(/2.?097\.15/).length).toBeGreaterThan(0))
    // Kein vorlaufender Fixpreis-Satz, keine Endziffern-Warnung: beim Bearbeiten steht der Betrag fest.
    expect(within(kalkulation).queryByText(/Endziffern/)).toBeNull()
  })

  it('speichert über dasselbe PATCH wie die alte Maske', async () => {
    const onDone = vi.fn()
    render(<QuoteEditForm quote={quote()} onDone={onDone} onCancel={() => {}} />)
    const arbeit = await screen.findByRole('region', { name: 'Arbeit' })
    const stunden = within(arbeit).getByLabelText('Stunden')
    await userEvent.clear(stunden)
    await userEvent.type(stunden, '6')

    await userEvent.click(screen.getByRole('button', { name: 'Änderungen speichern' }))

    await waitFor(() => expect(onDone).toHaveBeenCalled())
    const patch = mockFetch.mock.calls.find(c => c[0] === '/pwa/admin/quotes/7' && (c[1] as RequestInit)?.method === 'PATCH')
    expect(patch).toBeTruthy()
    const body = JSON.parse(String((patch![1] as RequestInit).body))
    expect(body.labor_items[0]).toMatchObject({ description: 'Montage', quantity: 6, unit_price: 95 })
  })

  it('«+ Materialposition» öffnet gleich die Katalogsuche und löst den Artikel auf (WW-128)', async () => {
    mockFetch.mockImplementation(async (path: string) => {
      if (path === '/pwa/admin/quotes/7/preview') return VORSCHAU
      if (path === '/pwa/admin/materials') {
        return [{ art_nr: 'K-1', name: 'Kurbelgetriebe', unit: 'Stk', unit_price: 40, calc_vk: 45 }]
      }
      return []
    })
    render(<QuoteEditForm quote={quote()} onDone={() => {}} onCancel={() => {}} />)
    const waren = await screen.findByRole('region', { name: 'Waren' })
    // Kein loses Suchfeld mehr über den Knöpfen.
    expect(within(waren).queryByPlaceholderText('Material wählen oder suchen…')).toBeNull()

    await userEvent.click(within(waren).getByRole('button', { name: '+ Materialposition' }))
    const karte = within(waren).getByRole('group', { name: 'Neue Materialposition' })
    const suche = within(karte).getByPlaceholderText('Material wählen oder suchen…')
    await waitFor(() => expect(document.activeElement).toBe(suche))

    await userEvent.click(await screen.findByText(/K-1 — Kurbelgetriebe/))
    expect(within(waren).queryByRole('group', { name: 'Neue Materialposition' })).toBeNull()
    expect(within(waren).getByDisplayValue('Kurbelgetriebe')).toBeTruthy()
    expect(within(waren).getByDisplayValue('45')).toBeTruthy()
  })

  it('«Ohne Katalog erfassen» hängt eine leere Materialkarte an', async () => {
    render(<QuoteEditForm quote={quote()} onDone={() => {}} onCancel={() => {}} />)
    const waren = await screen.findByRole('region', { name: 'Waren' })
    expect(within(waren).getAllByText('Material')).toHaveLength(1)

    await userEvent.click(within(waren).getByRole('button', { name: '+ Materialposition' }))
    await userEvent.click(within(waren).getByRole('button', { name: 'Ohne Katalog erfassen' }))

    expect(within(waren).queryByRole('group', { name: 'Neue Materialposition' })).toBeNull()
    expect(within(waren).getAllByText('Material')).toHaveLength(2)
  })

  it('ein Katalog-Artikel nach Lieferanten-Positionen kommt unten an und wird so gespeichert (§9)', async () => {
    mockFetch.mockImplementation(async (path: string) => {
      if (path === '/pwa/admin/quotes/7/preview') return VORSCHAU
      if (path === '/pwa/admin/quotes/7') return { status: 'ok', total_amount: 2097.15, fixed_price_missed: false }
      if (path === '/pwa/admin/materials') {
        return [{ art_nr: 'K-1', name: 'Kurbelgetriebe', unit: 'Stk', unit_price: 40, calc_vk: 45 }]
      }
      return []
    })
    const onDone = vi.fn()
    render(<QuoteEditForm quote={quote({
      material_items: [],
      extra_product_items: [
        { description: 'Lamellenstore Küche', quantity: 1, unit: 'Stk', unit_price: 900, total_price: 900, gruppe: 'Griesser Metallic', pos: 0 },
        { description: 'Lamellenstore Bad', quantity: 1, unit: 'Stk', unit_price: 600, total_price: 600, gruppe: 'Griesser Metallic', pos: 1 },
      ],
    })} onDone={onDone} onCancel={() => {}} />)
    const waren = await screen.findByRole('region', { name: 'Waren' })

    await userEvent.click(within(waren).getByRole('button', { name: '+ Materialposition' }))
    await userEvent.click(await screen.findByText(/K-1 — Kurbelgetriebe/))

    const felder = within(waren).getAllByPlaceholderText('Bezeichnung') as HTMLTextAreaElement[]
    expect(felder.map(t => t.value)).toEqual(['Lamellenstore Küche', 'Lamellenstore Bad', 'Kurbelgetriebe'])

    await userEvent.click(screen.getByRole('button', { name: 'Änderungen speichern' }))
    await waitFor(() => expect(onDone).toHaveBeenCalled())
    const patch = mockFetch.mock.calls.find(c => c[0] === '/pwa/admin/quotes/7' && (c[1] as RequestInit)?.method === 'PATCH')
    const body = JSON.parse(String((patch![1] as RequestInit).body))
    expect(body.extra_product_items.map((p: { pos: number }) => p.pos)).toEqual([0, 1])
    expect(body.material_items).toEqual([expect.objectContaining({ description: 'Kurbelgetriebe', pos: 2 })])
  })

  it('«Kopieren» setzt die Kopie einer Lieferanten-Position direkt darunter (WW-144)', async () => {
    const onDone = vi.fn()
    render(<QuoteEditForm quote={quote({
      material_items: [],
      extra_product_items: [
        { description: 'Lamisol III 90 — 888×1140', quantity: 1, unit: 'Stk', unit_price: 880.5, total_price: 880.5, ek_price: 700, margin_factor: 1.25, supplier_id: 's-1', gruppe: 'Griesser', pos: 0 },
        { description: 'Kurbel', quantity: 1, unit: 'Stk', unit_price: 40, total_price: 40, pos: 1 },
      ],
    })} onDone={onDone} onCancel={() => {}} />)
    const waren = await screen.findByRole('region', { name: 'Waren' })

    await userEvent.click(within(waren).getAllByRole('button', { name: 'Aktionen zur Position' })[0])
    await userEvent.click(screen.getByRole('menuitem', { name: 'Kopieren' }))

    const felder = within(waren).getAllByPlaceholderText('Bezeichnung') as HTMLTextAreaElement[]
    expect(felder.map(t => t.value)).toEqual(['Lamisol III 90 — 888×1140', 'Lamisol III 90 — 888×1140', 'Kurbel'])

    // Die Kopie ist eigenständig: Ändern trifft nur sie.
    await userEvent.type(felder[1], ' links')
    expect(felder[0].value).toBe('Lamisol III 90 — 888×1140')

    await userEvent.click(screen.getByRole('button', { name: 'Änderungen speichern' }))
    await waitFor(() => expect(onDone).toHaveBeenCalled())
    const patch = mockFetch.mock.calls.find(c => c[0] === '/pwa/admin/quotes/7' && (c[1] as RequestInit)?.method === 'PATCH')
    const body = JSON.parse(String((patch![1] as RequestInit).body))
    const nachPos = [...body.extra_product_items].sort((a: { pos: number }, b: { pos: number }) => a.pos - b.pos)
    expect(nachPos.map((p: { description: string }) => p.description))
      .toEqual(['Lamisol III 90 — 888×1140', 'Lamisol III 90 — 888×1140 links', 'Kurbel'])
    expect(nachPos[1]).toMatchObject({ unit_price: 880.5, supplier_id: 's-1', gruppe: 'Griesser' })
  })

  it('«Kopieren» an einer Arbeitszeile (WW-144)', async () => {
    render(<QuoteEditForm quote={quote()} onDone={() => {}} onCancel={() => {}} />)
    const arbeit = await screen.findByRole('region', { name: 'Arbeit' })

    await userEvent.click(within(arbeit).getByRole('button', { name: 'Aktionen zur Position' }))
    await userEvent.click(screen.getByRole('menuitem', { name: 'Kopieren' }))

    const stunden = within(arbeit).getAllByLabelText('Stunden') as HTMLInputElement[]
    expect(stunden.map(s => s.value)).toEqual(['4', '4'])
  })
})
