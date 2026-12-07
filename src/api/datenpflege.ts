// Datenpflege im Assistenten — docs/specs/assistent-datenpflege.md.
//
// Dubletten (Kunden, Projekte) zusammenführen, Datenleichen aufräumen, rückgängig
// machen. Der Assistent zeigt nur Karten; ausgeführt wird hier, nach Klick im Dialog.
// Typen aus dem Vertrag (`Antwort<'…'>`).

import { apiFetch } from './client'
import type { Antwort } from './generated'

export type DublettenListe = Antwort<'DublettenListe'>
export type DublettenGruppe = Antwort<'DublettenGruppe'>
export type DatenpflegeEintrag = Antwort<'DatenpflegeEintrag'>
export type DatenleichenListe = Antwort<'DatenleichenListe'>
export type DatenleichenGruppe = Antwort<'DatenleichenGruppe'>
export type DatenleicheFall = Antwort<'DatenleicheFall'>
export type Vorschau = Antwort<'ZusammenfuehrenVorschau'>
export type Ergebnis = Antwort<'DatenpflegeErgebnis'>
export type RueckgaengigErgebnis = Antwort<'RueckgaengigErgebnis'>
export type JournalListe = Antwort<'JournalListe'>
export type JournalEintrag = Antwort<'JournalEintrag'>

export type Art = 'kunde' | 'projekt'
export type Bereich = 'alle' | 'projekte' | 'offerten' | 'kunden'

const BASE = '/pwa/admin/datenpflege'
const LANG = 60_000

export function ladeDubletten(art: Art, suche = ''): Promise<DublettenListe> {
  const q = new URLSearchParams({ art })
  if (suche.trim()) q.set('suche', suche.trim())
  return apiFetch<DublettenListe>(`${BASE}/dubletten?${q}`, { timeoutMs: LANG })
}

export function ladeDatenleichen(bereich: Bereich = 'alle'): Promise<DatenleichenListe> {
  return apiFetch<DatenleichenListe>(`${BASE}/datenleichen?bereich=${bereich}`, { timeoutMs: LANG })
}

export function ladeVorschau(art: Art, bleibt: string, geht: string): Promise<Vorschau> {
  const q = new URLSearchParams({ art, bleibt, geht })
  return apiFetch<Vorschau>(`${BASE}/vorschau?${q}`)
}

export function zusammenfuehren(art: Art, bleibt: string, geht: string, wahl: Record<string, 'bleibt' | 'geht'>): Promise<Ergebnis> {
  return apiFetch<Ergebnis>(`${BASE}/zusammenfuehren`, {
    method: 'POST', body: JSON.stringify({ art, bleibt, geht, wahl }), timeoutMs: LANG,
  })
}

export async function nichtDieselben(art: Art, ids: string[]): Promise<void> {
  await apiFetch(`${BASE}/nicht-dieselben`, { method: 'POST', body: JSON.stringify({ art, ids }) })
}

export function aufraeumen(faelle: { code: string; id: string; aktion: string }[]): Promise<Ergebnis> {
  return apiFetch<Ergebnis>(`${BASE}/aufraeumen`, { method: 'POST', body: JSON.stringify({ faelle }), timeoutMs: LANG })
}

export function ladeJournal(): Promise<JournalListe> {
  return apiFetch<JournalListe>(`${BASE}/journal`)
}

export function rueckgaengig(journalId: string): Promise<RueckgaengigErgebnis> {
  return apiFetch<RueckgaengigErgebnis>(`${BASE}/journal/${encodeURIComponent(journalId)}/rueckgaengig`, {
    method: 'POST', timeoutMs: LANG,
  })
}
