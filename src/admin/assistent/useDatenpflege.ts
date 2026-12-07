// Datenzugriff der Datenpflege — TanStack Query mit dem gemeinsamen Client, ausdrücklich
// übergeben (refactoring-wachstum.md §19). Nach jedem Schreiben lädt `pflegeNeuLaden`
// Listen und Protokoll neu.
import { useQuery } from '@tanstack/react-query'
import { ladeDatenleichen, ladeDubletten, ladeJournal, ladeVorschau, type Art } from '../../api/datenpflege'
import { queryClient } from '../../shared/queryClient'

const KEY = ['datenpflege'] as const

export function useDubletten(art: Art) {
  return useQuery({ queryKey: [...KEY, 'dubletten', art], queryFn: () => ladeDubletten(art) }, queryClient)
}

export function useDatenleichen() {
  return useQuery({ queryKey: [...KEY, 'datenleichen'], queryFn: () => ladeDatenleichen('alle') }, queryClient)
}

export function useJournal() {
  return useQuery({ queryKey: [...KEY, 'journal'], queryFn: ladeJournal }, queryClient)
}

/** Vorschau eines Paars; `gcTime: 0` — nach dem Zusammenführen ist sie veraltet. */
export function useVorschau(art: Art, bleibt: string, geht: string) {
  return useQuery({
    queryKey: [...KEY, 'vorschau', art, bleibt, geht],
    queryFn: () => ladeVorschau(art, bleibt, geht),
    gcTime: 0,
  }, queryClient)
}

export function pflegeNeuLaden(): Promise<void> {
  return queryClient.invalidateQueries({ queryKey: KEY })
}
