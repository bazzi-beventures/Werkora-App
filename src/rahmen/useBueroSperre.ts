// Zustand der App-Sperre fürs Büro (Regeln: bueroSperre.ts). Ein Takt für alles: beim
// Start, beim Zurückkommen, beim Weggehen und jede Minute wird geprüft, ob die App zu
// lange weg war. Wenn ja, sperrt sie, sonst merkt sie sich die Nutzung.
import { useCallback, useEffect, useState } from 'react'
import type { UserInfo } from '../api/auth'
import { holeWege, merkeNutzung, sperreGilt, zuLangeWeg } from './bueroSperre'

const TAKT_MS = 60_000

export function useBueroSperre(user: UserInfo | null) {
  const konto = sperreGilt(user) ? user.authorized_user_id : null
  /** Das gesperrte Konto; ein anderes ist frisch angemeldet und damit offen. */
  const [gesperrtes, setGesperrtes] = useState<string | null>(null)
  // Beim Kaltstart schon im ersten Bild mit Konto sperren, nicht erst im Effekt danach.
  const [geprueft, setGeprueft] = useState<string | null>(null)
  if (konto !== geprueft) {
    setGeprueft(konto)
    if (konto && zuLangeWeg(konto)) setGesperrtes(konto)
  }
  const gesperrt = konto !== null && gesperrtes === konto

  useEffect(() => {
    if (!konto || gesperrt) return
    const takt = () => {
      if (zuLangeWeg(konto)) setGesperrtes(konto)
      else merkeNutzung(konto)
    }
    takt()
    const t = window.setInterval(() => { if (document.visibilityState === 'visible') takt() }, TAKT_MS)
    document.addEventListener('visibilitychange', takt)
    window.addEventListener('pagehide', takt)
    return () => {
      window.clearInterval(t)
      document.removeEventListener('visibilitychange', takt)
      window.removeEventListener('pagehide', takt)
    }
  }, [konto, gesperrt])

  useEffect(() => { if (konto) void holeWege(konto) }, [konto])

  /** Entsperrt oder frisch angemeldet. */
  const oeffne = useCallback((fuer: string) => {
    merkeNutzung(fuer)
    setGesperrtes(null)
  }, [])

  return { gesperrt, oeffne }
}
