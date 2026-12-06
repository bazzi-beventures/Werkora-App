/**
 * Werkora News — die freigegebenen Newsletter-Ausgaben als Seite (docs/specs/werkora-news.md §6).
 * Der Server filtert nach Rolle, Modulen und Beta; hier wird nur gelesen und quittiert.
 */
import { apiFetch } from './client'
import type { Antwort } from './generated'

export type NewsUebersicht = Antwort<'NewsUebersicht'>
export type NewsAusgabe = Antwort<'NewsAusgabe'>
export type NewsBereich = Antwort<'NewsBereich'>
export type NewsItem = Antwort<'NewsItem'>

export function getNews(alle = false): Promise<NewsUebersicht> {
  return apiFetch<NewsUebersicht>(`/pwa/news?alle=${alle ? 1 : 0}`)
}

export function markNewsGelesen(): Promise<Antwort<'NewsGelesen'>> {
  return apiFetch<Antwort<'NewsGelesen'>>('/pwa/news/gelesen', { method: 'POST' })
}
