// Korrekturantrag mit den Stempeln des Tages vorbefüllen (WW-122). Abends weiss
// niemand mehr, wann er am Morgen und am Mittag gestempelt hat. Geteilt von der
// Mitarbeiter-App (ArbeitsZeitScreen) und Admin «Meine Zeit» (MyTimeScreen).
//
// Lese-Pfad über TanStack Query mit dem gemeinsamen Client (refactoring-wachstum
// §19). Fehlt die Antwort (offline, Fehler), bleibt das Formular leer wie bisher:
// die Vorbefüllung ist eine Hilfe, keine Voraussetzung.
import { useEffect, useRef } from 'react'
import { useQuery } from '@tanstack/react-query'
import { getZeitTag, type ZeitTag } from '../api/chat'
import { vorbelegen, type KorrekturZeiten } from '../api/correction'
import { queryClient } from './queryClient'

export function useKorrekturVorbelegung<F extends KorrekturZeiten & { date: string }>(
  offen: boolean, date: string, setForm: (f: (prev: F) => F) => void,
): ZeitTag | undefined {
  const { data } = useQuery({
    queryKey: ['zeit', 'tag', date],
    queryFn: () => getZeitTag(date),
    enabled: offen && !!date,
    staleTime: 0,
    retry: false,
  }, queryClient)

  // Vorbefüllung des zuletzt übernommenen Tages: so erkennt `vorbelegen`, ob die
  // Felder seither angefasst wurden.
  const vorher = useRef<KorrekturZeiten | null>(null)
  useEffect(() => {
    if (!offen || !data || data.date !== date) return
    const alt = vorher.current
    vorher.current = data.vorschlag
    setForm(f => (f.date === data.date ? vorbelegen(f, data.vorschlag, alt) : f))
  }, [offen, data, date, setForm])

  return offen && data?.date === date ? data : undefined
}
