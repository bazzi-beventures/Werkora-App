import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import WerkoraNews from './WerkoraNews'
import { leseZiel } from './linkZiele'
import { queryClient } from '../queryClient'
import { NEWS_ZAEHLER_KEY } from './useNews'
import type { NewsUebersicht } from '../../api/news'

const getNews = vi.fn<() => Promise<NewsUebersicht>>()
const markNewsGelesen = vi.fn(async () => ({ ok: true }))
vi.mock('../../api/news', () => ({
  getNews: () => getNews(),
  markNewsGelesen: () => markNewsGelesen(),
}))

const ANTWORT: NewsUebersicht = {
  ungelesen: 1,
  ausgaben: [
    {
      key: '2026-12', freigegeben_am: '2026-12-03', subject: 'Neu im Dezember', intro: 'Kurz.', outro: '', ungelesen: true,
      bereiche: [
        { name: 'Für alle', items: [{ title: 'Schnellere Listen', text: 'Laden schneller.', link: '' }] },
        { name: 'Einsatzplanung', items: [
          { title: 'Reservationen', text: 'Termine markieren.', link: 'project-schedule' },
          { title: 'Fremdes Ziel', text: 'Ohne Knopf.', link: 'gibt-es-nicht' },
        ] },
      ],
    },
    {
      key: '2026-08', freigegeben_am: '2026-08-25', subject: 'Neu im August', intro: 'Alt.', outro: '', ungelesen: false,
      bereiche: [{ name: 'Für alle', items: [{ title: 'Support-Knopf', text: 't', link: '' }] }],
    },
  ],
}

beforeEach(() => {
  getNews.mockReset().mockResolvedValue(ANTWORT)
  markNewsGelesen.mockClear()
})

describe('WerkoraNews', () => {
  it('zeigt die neueste Ausgabe offen, nach Bereichen, ältere zugeklappt', async () => {
    render(<WerkoraNews app="admin" />)
    expect(await screen.findByText('Schnellere Listen')).toBeTruthy()
    expect(screen.getByText('Einsatzplanung')).toBeTruthy()
    expect(screen.getByText('neu')).toBeTruthy()
    expect(screen.getByText('Dezember 2026')).toBeTruthy()
    expect(screen.getByText('KW 49')).toBeTruthy()
    expect(screen.getByText('August 2026')).toBeTruthy()
    expect(screen.queryByText('Support-Knopf')).toBeNull()
    fireEvent.click(screen.getByText('Neu im August'))
    expect(screen.getByText('Support-Knopf')).toBeTruthy()
  })

  it('quittiert nach dem Laden und setzt den Zähler auf null', async () => {
    queryClient.setQueryData(NEWS_ZAEHLER_KEY, 1)
    render(<WerkoraNews app="admin" />)
    await waitFor(() => expect(markNewsGelesen).toHaveBeenCalledTimes(1))
    await waitFor(() => expect(queryClient.getQueryData(NEWS_ZAEHLER_KEY)).toBe(0))
  })

  it('«Zeig mir das» nur für bekannte Ziele', async () => {
    const onZiel = vi.fn()
    render(<WerkoraNews app="admin" adminScreens={new Set(['project-schedule', 'quotes'])} onZiel={onZiel} />)
    const knoepfe = await screen.findAllByRole('button', { name: /Zeig mir das/ })
    expect(knoepfe).toHaveLength(1)
    fireEvent.click(knoepfe[0])
    expect(onZiel).toHaveBeenCalledWith({ app: 'admin', screen: 'project-schedule' })
  })

  it('zeigt keinen Schalter für andere Bereiche', async () => {
    render(<WerkoraNews app="pwa" />)
    await screen.findByText('Schnellere Listen')
    expect(screen.queryByRole('checkbox')).toBeNull()
  })
})

describe('leseZiel', () => {
  const admin = new Set(['quotes'])
  it('trennt Admin- und PWA-Ziele', () => {
    expect(leseZiel('quotes', 'admin', admin)).toEqual({ app: 'admin', screen: 'quotes' })
    expect(leseZiel('quotes', 'pwa', admin)).toBeNull()
    expect(leseZiel('pwa:projekte', 'pwa', admin)).toEqual({ app: 'pwa', screen: 'projekte' })
    expect(leseZiel('pwa:projekte', 'admin', admin)).toBeNull()
    expect(leseZiel('pwa:gibtsnicht', 'pwa', admin)).toBeNull()
    expect(leseZiel('', 'admin', admin)).toBeNull()
  })
})

describe('newsStil', () => {
  it('Dezember-Ausgaben sind weihnachtlich, andere nicht', async () => {
    const { saison } = await import('./newsStil')
    expect(saison('2026-12-06')).toBe('weihnachten')
    expect(saison('2026-08-25')).toBeNull()
  })
})
