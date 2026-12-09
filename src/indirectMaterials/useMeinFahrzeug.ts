// «Mein Fahrzeug» lesen (Indirect Materials, docs/specs/indirect-materials.md §8).
//
// Eine Abfrage für Kachel und Screen: die Kachel auf der Startseite entscheidet damit, ob
// sie überhaupt erscheint (nur mit Zuteilung oder offener Bestätigung), der Screen zeigt
// dieselben Daten ohne zweiten Abruf. Jede erfolgreiche Antwort geht ins Lesepaket
// (`offlineStore.ts`); ohne Netz kommt der Stand von dort, mit `savedAt` für den
// `OfflineStandBadge` — nie ein leerer Normalzustand.
import { useQuery } from '@tanstack/react-query'
import type { UserInfo } from '../api/auth'
import { isNetworkError } from '../api/client'
import { getMein, type ImMein } from '../api/indirectMaterialsMein'
import { indirectMaterialsAn } from '../api/modules'
import { loadOfflinePackage, rememberIndirectMaterials } from '../api/offlineStore'
import { queryClient } from '../shared/queryClient'

export const MEIN_FAHRZEUG_KEY = ['indirect-materials', 'mein'] as const

export interface MeinStand {
  mein: ImMein
  /** Gesetzt, wenn der Stand aus dem Lesepaket kommt (offline). */
  offlineSeit: string | null
}

/** Ob das Konto «Mein Fahrzeug» überhaupt haben kann: Lager + Beta-Flag, nicht `user_light`. */
export function meinFahrzeugMoeglich(user: UserInfo | null): boolean {
  return !!user && user.role !== 'user_light' && indirectMaterialsAn(user)
}

/** Ein Abruf; ohne Netz der Stand aus dem Lesepaket, sonst wirft er weiter. */
export async function ladeMein(userId: string): Promise<MeinStand> {
  try {
    const mein = await getMein()
    rememberIndirectMaterials(userId, mein)
    return { mein, offlineSeit: null }
  } catch (e) {
    const paket = isNetworkError(e) ? loadOfflinePackage(userId) : null
    if (paket?.indirectMaterials) return { mein: paket.indirectMaterials, offlineSeit: paket.savedAt }
    throw e
  }
}

export function useMeinFahrzeug(user: UserInfo | null) {
  const userId = user?.authorized_user_id ?? ''
  return useQuery({
    queryKey: [...MEIN_FAHRZEUG_KEY, userId],
    queryFn: () => ladeMein(userId),
    enabled: meinFahrzeugMoeglich(user),
  }, queryClient)
}

/** Nach Bestätigen oder Melden: Kachel und Screen lesen neu. */
export function meinFahrzeugNeuLaden(): Promise<void> {
  return queryClient.invalidateQueries({ queryKey: MEIN_FAHRZEUG_KEY })
}
