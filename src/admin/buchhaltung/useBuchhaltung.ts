// Datenzugriff des Buchhaltungsassistenten — TanStack Query mit dem gemeinsamen
// Client (refactoring-wachstum.md §19). Jede Aktion legt ihre Antwort direkt in den
// Cache: die Karte nach einer Auswahl, die Nachrichten nach dem Chat — so bleibt der
// Hash fürs Buchen immer der der gezeigten Fassung.
import { useQuery } from '@tanstack/react-query'
import {
  getBeleg, getHistorie, getKonten, getVerlauf, listWissen, type BelegKarte, type BelegNachricht, type BuchhaltungVerlauf,
} from '../../api/buchhaltung'
import { queryClient } from '../../shared/queryClient'
import { wartet } from './buchhaltungLogik'

export const VERLAUF_KEY = ['buchhaltung', 'verlauf'] as const
export const KONTEN_KEY = ['buchhaltung', 'konten'] as const
export const WISSEN_KEY = ['buchhaltung', 'wissen'] as const
export const HISTORIE_KEY = ['buchhaltung', 'historie'] as const

/** Solange ein Beleg gelesen wird oder auf bexio wartet: alle 4 s nachsehen. */
export const NACHLADEN_MS = 4000

export function useVerlauf() {
  return useQuery({
    queryKey: VERLAUF_KEY,
    queryFn: getVerlauf,
    refetchInterval: q => (q.state.data && wartet(q.state.data.belege) ? NACHLADEN_MS : false),
    refetchIntervalInBackground: false,
  }, queryClient)
}

export function useKonten() {
  return useQuery({ queryKey: KONTEN_KEY, queryFn: () => getKonten(), staleTime: 10 * 60_000 }, queryClient)
}

/** Verlauf mit Suche; beim Tippen bleibt die letzte Liste stehen, bis die neue da ist. */
export function useHistorie(q: string) {
  return useQuery({
    queryKey: [...HISTORIE_KEY, q.trim()],
    queryFn: () => getHistorie(q),
    placeholderData: alt => alt,
  }, queryClient)
}

export function useBeleg(id: string | null) {
  return useQuery({
    queryKey: ['buchhaltung', 'beleg', id],
    queryFn: () => getBeleg(id as string),
    enabled: id !== null,
  }, queryClient)
}

export function useWissen() {
  return useQuery({ queryKey: WISSEN_KEY, queryFn: listWissen }, queryClient)
}

export function verlaufNeuLaden(): Promise<void> {
  return queryClient.invalidateQueries({ queryKey: VERLAUF_KEY })
}

/** Eine geänderte Karte in den Verlauf übernehmen (Auswahl, Buchen, Chat). */
export function setzeKarte(karte: BelegKarte): void {
  queryClient.setQueryData<BuchhaltungVerlauf>(VERLAUF_KEY, alt => alt && ({
    ...alt,
    belege: alt.belege.some(b => b.id === karte.id)
      ? alt.belege.map(b => (b.id === karte.id ? karte : b))
      : [karte, ...alt.belege],
  }))
}

export function entferneKarte(id: string): void {
  queryClient.setQueryData<BuchhaltungVerlauf>(VERLAUF_KEY, alt => alt && ({
    ...alt, belege: alt.belege.filter(b => b.id !== id),
  }))
}

/** Nachrichten des Gesprächs ohne Beleg anhängen (Doppel über die id vermieden). */
export function haengeAllgemeinAn(nachrichten: BelegNachricht[]): void {
  queryClient.setQueryData<BuchhaltungVerlauf>(VERLAUF_KEY, alt => {
    if (!alt) return alt
    const da = new Set(alt.allgemein.map(n => n.id))
    return { ...alt, allgemein: [...alt.allgemein, ...nachrichten.filter(n => !da.has(n.id))] }
  })
}
