import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { KpiKachel } from './KpiKachel'

// Die Regel der Übersicht: Farbe trägt eine Kachel erst mit einer Zahl über 0.
// Vorher war die Farbe an die Rubrik gebunden — «Rechnungen überfällig: 0»
// stand so rot da wie drei wirklich überfällige, und die eine Kachel mit einer
// Zahl ging zwischen zwölf Nullen unter.

function kachel(value: number | null, ton: 'info' | 'pendent' | 'kritisch' = 'kritisch') {
  const onClick = vi.fn()
  render(<KpiKachel label="Rechnungen überfällig" value={value} ton={ton} icon={null} onClick={onClick} />)
  return { knopf: screen.getByRole('button', { name: /Rechnungen überfällig/ }), onClick }
}

describe('KpiKachel', () => {
  it('tritt bei 0 zurück, egal welchen Ton sie trüge', () => {
    const { knopf } = kachel(0)
    expect(knopf.className).toContain('kpi-kachel--ruhig')
    expect(knopf.className).not.toContain('kpi-kachel--kritisch')
    expect(knopf.textContent).toContain('0')
  })

  it('trägt ihren Ton erst mit einer Zahl über 0', () => {
    const { knopf } = kachel(3)
    expect(knopf.className).toContain('kpi-kachel--kritisch')
    expect(knopf.className).not.toContain('kpi-kachel--ruhig')
  })

  it('zeigt «—» und bleibt ruhig, solange die Zahl fehlt', () => {
    const { knopf } = kachel(null, 'pendent')
    expect(knopf.textContent).toContain('—')
    expect(knopf.className).toContain('kpi-kachel--ruhig')
  })

  it('bleibt auch bei 0 ein Knopf, der weiterführt', () => {
    const { knopf, onClick } = kachel(0)
    fireEvent.click(knopf)
    expect(onClick).toHaveBeenCalledTimes(1)
  })
})
