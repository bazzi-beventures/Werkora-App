// Der Assistent an einem Beleg und die erlaubten Konten — TanStack Query mit dem
// gemeinsamen Client (refactoring-wachstum.md §19). Der Assistent wird nur geladen,
// wenn das Modul an ist; jede Aktion legt ihre Antwort direkt in den Cache
// (`setzeAssistent`), so sieht das Visum immer den Hash der gezeigten Fassung.
import { useQuery } from '@tanstack/react-query'
import { getBelegAssistent, listKonten, type BelegAssistent } from '../../api/belegAssistent'
import { queryClient } from '../../shared/queryClient'

export const assistentKey = (billId: string) => ['kreditoren', 'assistent', billId] as const
export const KONTEN_KEY = ['kreditoren', 'konten'] as const

export function useBelegAssistent(billId: string, aktiv: boolean) {
  return useQuery({
    queryKey: assistentKey(billId),
    queryFn: () => getBelegAssistent(billId),
    enabled: aktiv,
  }, queryClient)
}

/** Die Konten ändern sich selten — einmal je Sitzung reicht. */
export function useKonten(aktiv: boolean) {
  return useQuery({
    queryKey: KONTEN_KEY,
    queryFn: listKonten,
    enabled: aktiv,
    staleTime: Infinity,
  }, queryClient)
}

export function setzeAssistent(a: BelegAssistent): void {
  queryClient.setQueryData(assistentKey(a.bill_id), a)
}

export function assistentNeuLaden(billId: string): Promise<void> {
  return queryClient.invalidateQueries({ queryKey: assistentKey(billId) })
}
