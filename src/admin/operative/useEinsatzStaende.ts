import { useQuery } from '@tanstack/react-query'
import { type EinsatzStand, fetchEinsatzStaende } from '../../api/serviceBegleitung'
import { todayISO } from '../../api/schedule'
import { queryClient } from '../../shared/queryClient'
import { EINSATZ_TAKT, useTaktLaeuft } from './einsatzTakt'

/** Stand der Kundeneinsätze von heute fürs Büro, je Termin-id. */
export interface EinsatzStaende {
  date: string
  meldungen: Record<string, EinsatzStand>
}

export const EINSATZ_STAENDE_KEY = ['einsatzplanung', 'einsatz-staende'] as const

// Einmal je Minute: die Meldung des Monteurs soll in der Plantafel stehen, bevor
// das Büro den Kunden anruft — sekundengenau muss sie nicht sein. Nur solange das
// Werkzeug für dieses Konto an ist; sonst kein Abruf. Pause bei verstecktem Tab und
// offline: `useTaktLaeuft` (einsatzTakt.ts). Das Datum zählt je Abruf neu — über Mitternacht springt die
// Tafel beim nächsten Tick auf den neuen Tag, wie vorher.
export function useEinsatzStaende(aktiv: boolean): EinsatzStaende | null {
  const laeuft = useTaktLaeuft()
  const { data } = useQuery({
    queryKey: EINSATZ_STAENDE_KEY,
    // Ein Fehler kostet nur die Punkte — die Plantafel plant weiter.
    queryFn: (): Promise<EinsatzStaende> => fetchEinsatzStaende(todayISO()),
    enabled: aktiv && laeuft,
    ...EINSATZ_TAKT,
  }, queryClient)
  return aktiv ? data ?? null : null
}
