import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import StufenProLeiter from './StufenProLeiter'
import { leiterStufenZeilen } from './leiterStufenZeilen'
import type { PipelineLeiterAgg } from '../pipelineAggregation'

const leiter = (name: string, o: Partial<PipelineLeiterAgg>): PipelineLeiterAgg => ({
  projektleiter: name, projekte: 1,
  offertenOffen: 0, offertenOffenChf: 0, offertenEntwurf: 0,
  offertenAkzeptiert: 0, offertenAkzeptiertChf: 0,
  offertenNichtFakturiert: 0, offertenNichtFakturiertChf: 0,
  offertenAbgelehnt: 0, offertenAbgelehntChf: 0,
  projekteMitRapport: 0, rapporte: 0,
  rechnungenVersendet: 0, rechnungenChf: 0, rechnungenOffen: 0, rechnungenOffenChf: 0,
  rechnungenBezahlt: 0, bezahltChf: 0,
  ...o,
})

const daten = [
  leiter('Klein', { offertenOffenChf: 100, bezahltChf: 50 }),
  leiter('Gross', { offertenOffenChf: 1000, offertenNichtFakturiertChf: 500, rechnungenOffenChf: 200, bezahltChf: 300 }),
  leiter('Leer', {}),
]

describe('leiterStufenZeilen', () => {
  it('rechnet die vier Stufen je Leiter wie die Kacheln, sortiert nach Total, ohne leere', () => {
    const z = leiterStufenZeilen(daten)
    expect(z.map((x) => x.projektleiter)).toEqual(['Gross', 'Klein'])
    expect(z[0].betraege).toEqual([1000, 500, 200, 300])
    expect(z[0].total).toBe(2000)
    expect(z[1].betraege).toEqual([100, 0, 0, 50])
  })
})

describe('StufenProLeiter', () => {
  it('hebt die Auswahl hervor und meldet Klicks', () => {
    const onSelect = vi.fn()
    render(<StufenProLeiter perLeiter={daten} auswahl={new Set(['Klein'])} onSelect={onSelect} />)
    const klein = screen.getByRole('button', { name: /Klein/ })
    expect(klein).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: /Gross/ })).toHaveAttribute('aria-pressed', 'false')
    fireEvent.click(klein)
    expect(onSelect).toHaveBeenCalledWith('Klein')
    expect(screen.queryByText('Leer')).not.toBeInTheDocument()
  })

  it('zeigt nichts ohne Beträge', () => {
    const { container } = render(<StufenProLeiter perLeiter={[leiter('Leer', {})]} auswahl={null} onSelect={() => {}} />)
    expect(container).toBeEmptyDOMElement()
  })
})
