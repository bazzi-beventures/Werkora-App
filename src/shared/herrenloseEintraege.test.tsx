import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { SK } from '../api/storageKeys'
import { runStorageMigrations } from '../api/storageMigrations'
import { HerrenloseHinweis } from './HerrenloseHinweis'
import { HERRENLOS_KEY, ladeHerrenlose } from './herrenloseEintraege'

// Umzug v26 → v27 (docs/specs/sicherheits-audit-2026-11.md §5.3.4): im alten Format
// steht kein Besitzer. Zugeordnet wird nur, wenn das Gerät genau ein Konto kennt.

const STEMPEL = [{ action: 'clock_in', recorded_at: '2026-12-21T06:02:00Z' }]
const ENTWURF = [{ payload: { title: 'Storen ersetzen', customer_name: 'Muster AG' }, queued_at: 'x' }]

function altbestand() {
  localStorage.setItem('app_data_version', '26')
  localStorage.setItem('zeit_offline_queue', JSON.stringify(STEMPEL))
  localStorage.setItem('projektEntwurf_offline_queue', JSON.stringify(ENTWURF))
  localStorage.setItem('hinweise_offline_queue', '[{"task_id":"t1"}]')
}

const alteKeysWeg = () => ['zeit_offline_queue', 'projektEntwurf_offline_queue', 'hinweise_offline_queue']
  .every(k => localStorage.getItem(k) === null)

beforeEach(() => { localStorage.clear(); vi.restoreAllMocks() })

describe('Umzug der Warteschlangen', () => {
  it('eigenes Handy: alles geht an das einzige bekannte Konto', () => {
    altbestand()
    localStorage.setItem(SK.AUTHORIZED_USER_ID, 'u1')
    localStorage.setItem('start-snapshot:u1', '{}')
    runStorageMigrations()

    expect(JSON.parse(localStorage.getItem('zeit_offline_queue:u1')!)).toEqual(STEMPEL)
    expect(JSON.parse(localStorage.getItem('projektEntwurf_offline_queue:u1')!)).toEqual(ENTWURF)
    expect(localStorage.getItem('hinweise_offline_queue:u1')).not.toBeNull()
    expect(alteKeysWeg()).toBe(true)
    expect(localStorage.getItem(HERRENLOS_KEY)).toBeNull()
  })

  it.each([
    ['zwei Konten', () => {
      localStorage.setItem(SK.AUTHORIZED_USER_ID, 'u1')
      localStorage.setItem('zuletzt-projekte:u2', '[]') // längst abgemeldet
    }],
    ['kein Konto', () => {}],
  ])('%s: niemandem zugeordnet, aber gemeldet', (_name, vorher) => {
    altbestand()
    vorher()
    runStorageMigrations()

    expect(localStorage.getItem('zeit_offline_queue:u1')).toBeNull()
    expect(localStorage.getItem('zeit_offline_queue:u2')).toBeNull()
    expect(alteKeysWeg()).toBe(true)
    expect(ladeHerrenlose('u1')).toEqual({ stempel: STEMPEL, entwuerfe: ['Storen ersetzen'] })
    // Kundendaten der Entwürfe bleiben nicht liegen.
    expect(localStorage.getItem(HERRENLOS_KEY)).not.toContain('Muster AG')
  })

  it('leere oder kaputte Schlangen erzeugen keinen Hinweis', () => {
    localStorage.setItem('app_data_version', '26')
    localStorage.setItem('zeit_offline_queue', '[]')
    localStorage.setItem('projektEntwurf_offline_queue', '{kaputt')
    runStorageMigrations()
    expect(alteKeysWeg()).toBe(true)
    expect(localStorage.getItem(HERRENLOS_KEY)).toBeNull()
  })

  it('Abbruch mittendrin: der nächste Start verdoppelt keine Stempel', () => {
    altbestand()
    localStorage.setItem(SK.AUTHORIZED_USER_ID, 'u1')
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const echt = localStorage.setItem.bind(localStorage)
    const spy = vi.spyOn(localStorage, 'setItem').mockImplementation((k: string, v: string) => {
      if (k.startsWith('projektEntwurf')) throw new Error('quota exceeded')
      echt(k, v)
    })
    runStorageMigrations()
    spy.mockRestore()
    runStorageMigrations()

    expect(JSON.parse(localStorage.getItem('zeit_offline_queue:u1')!)).toEqual(STEMPEL)
    expect(JSON.parse(localStorage.getItem('projektEntwurf_offline_queue:u1')!)).toEqual(ENTWURF)
  })
})

describe('HerrenloseHinweis', () => {
  const hinterlege = (am = new Date().toISOString()) => localStorage.setItem(HERRENLOS_KEY, JSON.stringify({
    am, stempel: STEMPEL, entwuerfe: ['Storen ersetzen'], ausgeblendet: [],
  }))

  it('nennt die Stempel; Ausblenden gilt nur für das eigene Konto und die eigene Art', () => {
    hinterlege()
    render(<HerrenloseHinweis art="stempel" userId="u1" />)
    expect(screen.getByText(/Einstempeln 21\.12/)).toBeInTheDocument()
    fireEvent.click(screen.getByText('Ausblenden'))
    expect(screen.queryByText(/nicht gebucht/)).toBeNull()

    expect(ladeHerrenlose('u1')).toEqual({ stempel: [], entwuerfe: ['Storen ersetzen'] })
    expect(ladeHerrenlose('u2').stempel).toEqual(STEMPEL)
  })

  it('verschwindet nach 14 Tagen vom Gerät', () => {
    hinterlege(new Date(Date.now() - 15 * 86_400_000).toISOString())
    const { container } = render(<HerrenloseHinweis art="stempel" userId="u1" />)
    expect(container.innerHTML).toBe('')
    expect(localStorage.getItem(HERRENLOS_KEY)).toBeNull()
  })
})
