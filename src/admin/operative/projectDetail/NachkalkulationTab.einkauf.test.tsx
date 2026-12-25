/**
 * Block «Lieferantenrechnungen (effektiv)» in der Nachkalkulation —
 * docs/specs/lieferantenrechnung-bexio.md §8.4.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import { ApiError } from '../../../api/client'

const fetchKpiView = vi.fn()
const getProjektEinkauf = vi.fn()
vi.mock('../../../api/kpiViews', () => ({ fetchKpiView: (...a: unknown[]) => fetchKpiView(...a) }))
vi.mock('../../../api/kreditoren', () => ({ getProjektEinkauf: (id: string) => getProjektEinkauf(id) }))

import { NachkalkulationTab } from './NachkalkulationTab'

const ROW = {
  projekt_id: 'p1', total_materialkosten_intern: 420,
  // Bestellte Storen gehören zum geplanten Einkauf, auch die noch nicht verrechneten.
  total_projektware_intern: 5000, projektware_offen: 3000, projektware_ohne_ek: 0, positionen_ohne_ek: 0,
  lohn_ohne_satz: 0, material_ohne_preis: 0, lohn_intern_ohne_satz: 0, material_ohne_ek: 0, material_ek_geschaetzt: 0,
}

beforeEach(() => {
  fetchKpiView.mockReset().mockResolvedValue([ROW])
  getProjektEinkauf.mockReset()
})

describe('Nachkalkulation — Lieferantenrechnungen', () => {
  it('ohne Modul wird nichts geladen', async () => {
    render(<NachkalkulationTab projectId="p1" />)
    expect(await screen.findByText('Eigenkosten')).toBeTruthy()
    expect(getProjektEinkauf).not.toHaveBeenCalled()
    expect(screen.queryByText('Lieferantenrechnungen (effektiv)')).toBeNull()
  })

  it('effektiv gegen geplant mit Abweichung, offene als Hinweis', async () => {
    getProjektEinkauf.mockResolvedValue({ rechnungen: 2, offen: 1, material: 8910, fremdleistung: 1200, uebrige: 0, total: 10110 })
    render(<NachkalkulationTab projectId="p1" kreditoren />)
    expect(await screen.findByText(/^\+CHF 490\.00 \(\+5[.,]8 %\)$/)).toBeTruthy()
    expect(screen.getByText('Lieferantenrechnungen (effektiv)')).toBeTruthy()
    expect(screen.getByText('1 Rechnung(en) noch nicht visiert — zählen noch nicht')).toBeTruthy()
  })

  it('«Noch keine Lieferantenrechnung» statt 0', async () => {
    getProjektEinkauf.mockResolvedValue({ rechnungen: 0, offen: 0, material: null, fremdleistung: null, uebrige: null, total: null })
    render(<NachkalkulationTab projectId="p1" kreditoren />)
    expect(await screen.findByText('Noch keine Lieferantenrechnung')).toBeTruthy()
  })

  it('403 lässt den Block still weg', async () => {
    getProjektEinkauf.mockRejectedValue(new ApiError(403, 'Kein Zugriff'))
    render(<NachkalkulationTab projectId="p1" kreditoren />)
    expect(await screen.findByText('Eigenkosten')).toBeTruthy()
    // Während des Ladens steht der Block mit Titel und «Laden…» da; erst die
    // abgelehnte Anfrage nimmt ihn weg. Darauf warten statt einen Takt zu raten —
    // unter CI-Last war die Ablehnung nach `setTimeout(0)` noch nicht verarbeitet.
    await waitFor(() => expect(getProjektEinkauf).toHaveBeenCalledWith('p1'))
    await waitFor(() => expect(screen.queryByText('Lieferantenrechnungen (effektiv)')).toBeNull())
    expect(screen.queryByText('Laden…')).toBeNull()
  })
})

describe('Nachkalkulation — Projektware', () => {
  it('zeigt den Einkauf der bestellten Ware und was davon noch nicht zählt', async () => {
    render(<NachkalkulationTab projectId="p1" />)
    expect(await screen.findByText('Projektware')).toBeTruthy()
    expect(screen.getByText(/Bestellte Ware für CHF 3.000\.00 \(Einkauf\) ist noch nicht verrechnet/)).toBeTruthy()
  })

  it('sagt, warum der Gewinn fehlt oder zu hoch ist', async () => {
    fetchKpiView.mockResolvedValue([{ ...ROW, projektware_offen: 0, projektware_ohne_ek: 1, positionen_ohne_ek: 2 }])
    const { unmount } = render(<NachkalkulationTab projectId="p1" />)
    expect(await screen.findByText(/^1 Lieferantenposition\(en\) der Offerte ohne Einkaufspreis/)).toBeTruthy()
    unmount()
    fetchKpiView.mockResolvedValue([{ ...ROW, projektware_offen: 0, positionen_ohne_ek: 2 }])
    render(<NachkalkulationTab projectId="p1" />)
    expect(await screen.findByText(/^2 Position\(en\) der Offerte ohne Einkaufspreis\. Ist es eingekaufte Ware/)).toBeTruthy()
  })
})
