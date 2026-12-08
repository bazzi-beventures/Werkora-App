// Projektleiter-Filter in den Seitenpanels der Dashboard-Kacheln. Eine Auswahl fürs
// ganze Dashboard: wer «Müller» wählt, sieht in jedem Panel, das er danach öffnet,
// nur noch Müllers Projekte. Die Zahlen auf den Kacheln bleiben die des Betriebs.
//
// Nur für Manager und Manager light (und Superadmin) — dieselben Rollen wie die
// Kennzahlen (`hasKpiAccess`). Für alle anderen gibt es keine Auswahl, die Panels
// zeigen dann wie bisher alles.
//
// Gefiltert wird nach dem heutigen Projektleiter des Projekts (`projects.projektleiter_id`),
// wie der Filter der Offerten- und Rechnungsliste.
import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { getAdminStaff } from '../../api/admin/staff'
import { queryClient } from '../../shared/queryClient'

export interface ProjektleiterOption {
  id: string
  name: string
}

export interface ProjektleiterAuswahl {
  options: ProjektleiterOption[]
  value: string | null
  onChange: (next: string | null) => void
}

export const PROJEKTLEITER_OPTIONEN_KEY = ['dashboard', 'projektleiter-optionen'] as const

/** Mitarbeiter mit Projektleiter-Häkchen, nach Name. Reine Funktion. */
export function projektleiterOptionen(staff: { id: string; name: string; projektleiter?: boolean | null }[]): ProjektleiterOption[] {
  return staff
    .filter(s => s.projektleiter)
    .map(s => ({ id: s.id, name: s.name }))
    .sort((a, b) => a.name.localeCompare(b.name))
}

/** Die Auswahl fürs Dashboard — `undefined`, wenn die Rolle sie nicht hat. */
export function useProjektleiterAuswahl(aktiv: boolean): ProjektleiterAuswahl | undefined {
  const [value, setValue] = useState<string | null>(null)
  const { data } = useQuery({
    queryKey: PROJEKTLEITER_OPTIONEN_KEY,
    queryFn: async () => projektleiterOptionen(await getAdminStaff()),
    enabled: aktiv,
    staleTime: 5 * 60_000,
  }, queryClient)
  if (!aktiv) return undefined
  return { options: data ?? [], value, onChange: setValue }
}

/** Zeilen eines Projektleiters; ohne Auswahl alle. Reine Funktion. */
export function nachProjektleiter<T extends { projektleiter_id?: string | null }>(
  rows: T[], projektleiterId: string | null | undefined,
): T[] {
  if (!projektleiterId) return rows
  return rows.filter(r => r.projektleiter_id === projektleiterId)
}

/** Leertext, wenn erst die Auswahl die Liste leert. */
export const LEER_FUER_PROJEKTLEITER = 'Nichts für diesen Projektleiter'
