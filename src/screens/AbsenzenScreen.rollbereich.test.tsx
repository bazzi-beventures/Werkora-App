import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import AbsenzenScreen from './AbsenzenScreen'

// Ferienanspruch, Antrag und Liste rollten je für sich und teilten sich die Resthöhe:
// am Handy blieb dem Formular ein Fenster von gut 100 px, «Einreichen» lag darunter.
// jsdom rechnet kein Layout, darum hält der Test den Aufbau fest: ein Rollbereich.
// Die Regeln dazu prüft absenzenCss.test.mjs.

vi.mock('../api/chat', () => ({
  fetchMyAbsences: vi.fn(async () => [
    { id: 'a1', type: 'vacation', date_start: '2027-02-15', date_end: '2027-02-19', status: 'approved' },
  ]),
  fetchVacationEntitlement: vi.fn(async () => ({
    entitlement: 25, used: 0, taken: 0, planned: 0, remaining: 25, source: 'tenant_default',
  })),
  createAbsenceRequest: vi.fn(async () => { throw new Error('Netz weg') }),
}))

async function oeffneFormular() {
  const { container } = render(
    <AbsenzenScreen onBack={() => {}} onNavHome={() => {}} onNavProfile={() => {}} onLoggedOut={() => {}} />
  )
  await screen.findByText('Genehmigt')
  fireEvent.click(screen.getByText('Abwesenheit beantragen'))
  return { container, rollbereich: container.querySelector('.absenzen-scroll')! }
}

describe('AbsenzenScreen — ein Rollbereich', () => {
  it('fasst Ferienanspruch, Formular und Liste zusammen, die Navigation bleibt draussen', async () => {
    const { container, rollbereich } = await oeffneFormular()
    expect(rollbereich.contains(screen.getByText(/^Ferienanspruch/))).toBe(true)
    expect(rollbereich.contains(screen.getByRole('button', { name: 'Einreichen' }))).toBe(true)
    expect(rollbereich.contains(container.querySelector('.bericht-table'))).toBe(true)
    expect(rollbereich.contains(container.querySelector('.nav-bar'))).toBe(false)
  })

  it('zeigt die Rückmeldung ausserhalb, damit sie nicht weggerollt ist', async () => {
    const { rollbereich } = await oeffneFormular()
    fireEvent.click(screen.getByRole('button', { name: 'Einreichen' }))
    expect(rollbereich.contains(await screen.findByText(/Fehler beim Einreichen/))).toBe(false)
  })
})
