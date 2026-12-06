// Daten der Seite «Werkora News» (docs/specs/werkora-news.md §6, §7) über TanStack
// Query mit dem gemeinsamen Client (refactoring-wachstum.md §19).
//
// Zwei Schlüssel mit Absicht: die Seite hält ihre Antwort samt «neu»-Markierungen,
// während sie offen ist; der Zähler am Menüeintrag fällt nach dem Quittieren sofort
// auf null. Ein gemeinsamer Schlüssel liesse beim Quittieren die Markierungen der
// offenen Seite verschwinden, bevor jemand sie gelesen hat.
import { useQuery } from '@tanstack/react-query'
import { getNews, markNewsGelesen } from '../../api/news'
import { queryClient } from '../queryClient'

export const NEWS_ZAEHLER_KEY = ['news', 'zaehler'] as const

/** Anzahl ungelesener Ausgaben für den Punkt am Menüeintrag; 0 ohne Modul oder bei Fehler. */
export function useNewsUngelesen(aktiv: boolean): number {
  const { data } = useQuery({
    queryKey: NEWS_ZAEHLER_KEY,
    queryFn: async () => (await getNews(false)).ungelesen,
    enabled: aktiv,
    staleTime: 10 * 60_000,
  }, queryClient)
  return aktiv ? data ?? 0 : 0
}

export function useNewsSeite(alle: boolean) {
  return useQuery({ queryKey: ['news', 'seite', alle], queryFn: () => getNews(alle) }, queryClient)
}

/** Quittiert die geöffnete Seite. Ein Fehler bleibt still: der Punkt kommt dann eben wieder. */
export async function quittiereNews(): Promise<void> {
  try {
    await markNewsGelesen()
    queryClient.setQueryData(NEWS_ZAEHLER_KEY, 0)
  } catch { /* nächstes Öffnen versucht es wieder */ }
}
