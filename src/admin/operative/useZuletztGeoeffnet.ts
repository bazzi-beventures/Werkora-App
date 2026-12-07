import { useEffect, useState } from 'react'
import type { Project } from '../../api/admin/projects'
import { eintragAus, leseZuletzt, merke, schreibeZuletzt, type ZuletztEintrag } from './zuletztGeoeffnet'

/**
 * Merkt sich jedes geöffnete Projekt (neueste zuerst, höchstens 30) für dieses
 * Konto und gibt die Liste zurück. `offen` ist das gerade geöffnete Projekt —
 * jeder Wechsel auf ein anderes Projekt ist ein Eintrag.
 */
export function useZuletztGeoeffnet(userId: string | null, offen: Project | null): ZuletztEintrag[] {
  const [liste, setListe] = useState<ZuletztEintrag[]>([])
  // Beim Kontowechsel (oder sobald /pwa/me da ist) die gemerkte Liste laden.
  useEffect(() => { setListe(leseZuletzt(userId)) }, [userId])

  const offenId = offen?.id ?? null
  useEffect(() => {
    if (!userId || !offen) return
    const neu = merke(leseZuletzt(userId), eintragAus(offen))
    schreibeZuletzt(userId, neu)
    setListe(neu)
    // Nur der Wechsel des Projekts zählt, nicht jede Änderung an der Zeile.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, offenId])

  return liste
}
