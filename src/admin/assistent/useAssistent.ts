// Datenzugriff des Büro-Assistenten — TanStack Query mit dem gemeinsamen Client
// (refactoring-wachstum.md §19). Der Chat selbst hält seine Nachrichten im Speicher
// des Screens; gelesen wird hier nur der Verlauf.
import { useQuery } from '@tanstack/react-query'
import { listeGespraeche } from '../../api/assistent'
import { queryClient } from '../../shared/queryClient'

export const LISTE_KEY = ['assistent', 'gespraeche'] as const

export function useGespraeche(q: string) {
  return useQuery({
    queryKey: [...LISTE_KEY, q.trim()],
    queryFn: () => listeGespraeche(q),
    placeholderData: alt => alt,
  }, queryClient)
}

export function listeNeuLaden(): Promise<void> {
  return queryClient.invalidateQueries({ queryKey: LISTE_KEY })
}
