// Netzstatus der App-Hülle: Offline-Streifen und der zweite der drei Netz-Momente
// (docs/specs/offline-modus.md §4.5.5). Aus App.tsx gezogen (Charge U Punkt 3).
//
// Nicht zu verwechseln mit shared/useOnline.ts: jener sperrt einzelne Knöpfe,
// dieser hier schickt beim Wiederverbinden ab, was auf der Baustelle liegen blieb.
import { useEffect, useRef, useState } from 'react'
import type { UserInfo } from '../api/auth'
import { sendeWartendeLieferscheine } from '../api/lieferscheinQueue'
import { hasModule, rapportFormularOffen } from '../api/modules'
import { syncOfflineRapporte } from '../api/rapportSync'

/** `true`, solange der Browser offline meldet. */
export function useNetzStatus(user: UserInfo | null): boolean {
  const [isOffline, setIsOffline] = useState(!navigator.onLine)
  // Der `online`-Handler ist einmalig registriert (leere Abhängigkeiten) und
  // sähe sonst dauerhaft den User vom ersten Render — also `null`. Ein Ref statt
  // einer Abhängigkeit: den Listener bei jedem User-Wechsel neu zu setzen wäre
  // teurer als das Ref und würde ein Netz-Ereignis mitten im Austausch verlieren.
  const userRef = useRef<UserInfo | null>(user)
  useEffect(() => { userRef.current = user }, [user])

  useEffect(() => {
    const goOnline = () => {
      setIsOffline(false)
      // Zweiter der drei Netz-Momente (docs/specs/offline-modus.md §4.5.5): was
      // auf der Baustelle erfasst wurde, geht raus, sobald die Verbindung
      // zurück ist — auch wenn der Monteur die App gar nicht bedient.
      const u = userRef.current
      if (u) {
        void syncOfflineRapporte(u.authorized_user_id, {
          enabled: rapportFormularOffen(u),
        })
        // Lieferscheine aus dem Funkloch landen im Eingang (lieferschein-erfassung.md §3.4).
        if (hasModule(u, 'lieferschein_erfassung')) void sendeWartendeLieferscheine(u.authorized_user_id)
      }
    }
    const goOffline = () => setIsOffline(true)
    window.addEventListener('online', goOnline)
    window.addEventListener('offline', goOffline)
    return () => {
      window.removeEventListener('online', goOnline)
      window.removeEventListener('offline', goOffline)
    }
  }, [])

  return isOffline
}
