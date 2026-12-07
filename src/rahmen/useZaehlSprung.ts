// Sprung in eine bestimmte Inventur-Zählung (Push oder Kaltstart über
// #/inventur/<id>), aus App.tsx gezogen (Charge U Punkt 3).
import { useCallback, useEffect, useState } from 'react'
import type { UserInfo } from '../api/auth'
import { takeCountDeepLink } from '../shared/deepLink'
import type { Navigation } from './useNavigation'

export function useZaehlSprung(user: UserInfo | null, { screen, setScreen }: Navigation) {
  const [inventurCountId, setInventurCountId] = useState<string | null>(null)

  // Der Sprung wartet in shared/deepLink.ts, bis jemand angemeldet ist —
  // dazwischen liegt im Zweifel ein ganzer Login.
  //
  // Er landet für JEDE Rolle im Inventur-Screen, nicht rollenabhängig in der
  // Admin-App: Das ist die Maske, in der gezählt wird, und sie funktioniert für
  // beide. Der Admin, der stattdessen die Tabelle will, findet sie weiterhin
  // unter Material → Inventur.
  useEffect(() => {
    if (!user || screen === 'loading' || screen === 'login' || screen === 'pin') return
    const link = takeCountDeepLink()
    if (!link) return
    setInventurCountId(link.countId)
    setScreen('inventur')
  }, [user, screen, setScreen])

  const zaehlungGeoeffnet = useCallback(() => setInventurCountId(null), [])

  return { inventurCountId, zaehlungGeoeffnet }
}
