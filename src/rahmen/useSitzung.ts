// Sitzung der App-Hülle: angemeldetes Konto, Kaltstart, Anmelden/Abmelden und
// die abgelaufene Sitzung. Aus App.tsx gezogen (Charge U Punkt 3) — ohne
// Verhaltensänderung; App.boot.test.tsx fährt den Kaltstart durch.
import { useCallback, useEffect, useState } from 'react'
import { bedieneKonto, getMe, raeumeKontoReste, type UserInfo } from '../api/auth'
import { ApiError, resetSessionExpiredFlag } from '../api/client'
import { sendeWartendeLieferscheine } from '../api/lieferscheinQueue'
import { hasModule, rapportFormularOffen } from '../api/modules'
import { prefetchOfflinePackage } from '../api/offlineStore'
import { gleichePushAb } from '../api/pushKonto'
import { syncOfflineRapporte } from '../api/rapportSync'
import {
  START_TIMEOUT_MS, loadStartSnapshot, saveMeSnapshot, withTimeout,
} from '../api/startSnapshot'
import { gespeicherteUserId, hatGespeicherteIdentitaet } from './gespeicherteIdentitaet'
import { nextScreenAfterLogin, startScreen } from './screenRegeln'
import type { MandantBranding } from './useMandantBranding'
import type { Navigation } from './useNavigation'

/** Der Server hat dieses Konto bestätigt (`/pwa/me`), nicht nur der Snapshot. */
function kontoBestaetigt(u: UserInfo) {
  saveMeSnapshot(u)
  void gleichePushAb(u.authorized_user_id)
}

export function useSitzung(
  { setScreen, resetTo }: Navigation,
  { applyBranding, loadBranding }: MandantBranding,
) {
  const [user, setUser] = useState<UserInfo | null>(null)
  const [authExpiredAt, setAuthExpiredAt] = useState<number | null>(null)

  useEffect(() => {
    const onAuthExpired = () => {
      const storedIdentity = hatGespeicherteIdentitaet()
      setUser(null)
      void raeumeKontoReste()
      resetTo(storedIdentity ? 'login' : 'pin')
      setAuthExpiredAt(Date.now())
    }
    window.addEventListener('auth:expired', onAuthExpired)
    return () => window.removeEventListener('auth:expired', onAuthExpired)
  }, [resetTo])

  useEffect(() => {
    if (authExpiredAt === null) return
    const t = window.setTimeout(() => setAuthExpiredAt(null), 8000)
    return () => window.clearTimeout(t)
  }, [authExpiredAt])

  // Kaltstart (docs/specs/pwa-neuladen.md §3.5): liegt ein Stand vom letzten
  // Start da, zeichnet die App daraus, sobald /pwa/me länger als 5 s braucht
  // oder nicht durchkommt — und ersetzt ihn, wenn die Antwort da ist. Ohne
  // Stand wie bisher: warten auf /pwa/me, aufs Branding höchstens 5 s.
  //
  // Läuft genau einmal beim Mount: alle Abhängigkeiten sind stabile Callbacks
  // bzw. State-Setter. Die hinterlegte Identität gilt bewusst mit dem Stand beim
  // Start (bis 2026-12 las App.tsx sie im ersten Render, hier im Effekt direkt
  // danach — dazwischen schreibt niemand den localStorage).
  useEffect(() => {
    const identitaetBeimStart = hatGespeicherteIdentitaet()
    const snap = loadStartSnapshot(gespeicherteUserId())
    if (snap?.branding) applyBranding(snap.branding)
    const brandingDone = withTimeout(loadBranding(), START_TIMEOUT_MS)
    const mePromise = getMe()
    // Nur eine abgelehnte Sitzung schickt zum Login. Netz- oder Serverfehler
    // mit Snapshot: die App bleibt benutzbar, der Server prüft ohnehin jeden Aufruf.
    const abgelehnt = (err: unknown) =>
      err instanceof ApiError && (err.status === 401 || err.status === 403)
    const zumLogin = () => setScreen(identitaetBeimStart ? 'login' : 'pin')

    const starte = (u: UserInfo, live: boolean) => {
      setUser(u)
      setScreen(nextScreenAfterLogin(u))
      if (live) kontoBestaetigt(u)
      else bedieneKonto(u)
      // Offline-Lesepaket im Netz-Moment füllen (docs/specs/offline-modus.md
      // §3.3). Erst hier, weil der Snapshot pro Mitarbeiter geschlüsselt ist
      // und die id aus /pwa/me kommt. Läuft nebenher, gedrosselt auf 15
      // Minuten, und wirft nie — der Start darf nicht daran hängen.
      // `user_light` ist reiner Zeiterfasser und sieht gar keine Projekte:
      // die Route antwortete mit 403, und ein erwarteter Fehler im
      // Netzwerk-Log ist Lärm.
      if (u.role !== 'user_light') {
        void prefetchOfflinePackage(u.authorized_user_id, { scheduling: hasModule(u, 'scheduling') })
        // Erster der drei Netz-Momente: wartende Rapporte hochladen und den
        // Materialkatalog spiegeln (§4.5.5).
        void syncOfflineRapporte(u.authorized_user_id, {
          enabled: rapportFormularOffen(u),
        })
      }
      // Ausserhalb der Weiche oben: auch `user_light` darf Lieferscheine fotografieren.
      if (live && hasModule(u, 'lieferschein_erfassung')) void sendeWartendeLieferscheine(u.authorized_user_id)
    }

    // Die echte Antwort nach einem Start aus dem Snapshot: Stand ersetzen,
    // den Bildschirm aber lassen, wo der Nutzer inzwischen ist — ausser die
    // Datenschutz-Zustimmung ist (neu) fällig.
    const nachreichen = (u: UserInfo) => {
      setUser(u)
      kontoBestaetigt(u)
      if (u.consent_required) setScreen('consent')
    }

    void (async () => {
      if (snap?.me) {
        const fallback = snap.me
        try {
          const res = await withTimeout(mePromise, START_TIMEOUT_MS)
          if (!res.timedOut) { starte(res.value, true); return }
        } catch (err) {
          if (abgelehnt(err)) { zumLogin(); return }
          starte(fallback, false)
          return
        }
        starte(fallback, false)
        mePromise.then(nachreichen).catch(err => { if (abgelehnt(err)) zumLogin() })
        return
      }
      try {
        const u = await mePromise
        await brandingDone.catch(() => undefined)
        starte(u, true)
      } catch {
        zumLogin()
      }
    })()
  }, [applyBranding, loadBranding, setScreen])

  // Abmelden landet je nach hinterlegter Identität auf Login oder PIN.
  const goToAuth = useCallback(() => {
    const storedIdentity = hatGespeicherteIdentitaet()
    setUser(null)
    resetTo(storedIdentity ? 'login' : 'pin')
  }, [resetTo])

  // PIN oder Passwort bestätigt: frisches Konto holen, dann wie beim Kaltstart
  // weiter (Zustimmung fällig → Consent, sonst Startseite der Rolle).
  const angemeldet = useCallback(() => {
    resetSessionExpiredFlag()
    setAuthExpiredAt(null)
    getMe().then(u => { setUser(u); kontoBestaetigt(u); loadBranding(); resetTo(nextScreenAfterLogin(u)) }).catch(() => resetTo('pin'))
  }, [loadBranding, resetTo])

  // Erster Login: nach der Zustimmung dieselbe Startseite wie sonst —
  // ein Admin gehört ins Dashboard, nicht auf die Monteur-Startseite.
  const zugestimmt = useCallback((bisher: UserInfo) => {
    getMe().then(u => { setUser(u); resetTo(startScreen(u)) }).catch(() => resetTo(startScreen(bisher)))
  }, [resetTo])

  // Betreiber-Konto bricht die MFA-Bestätigung ab (docs/specs/betreiber-mfa.md §6.10).
  const mfaAbgemeldet = useCallback(() => {
    setUser(null)
    resetTo('login')
  }, [resetTo])

  return { user, authExpiredAt, goToAuth, angemeldet, zugestimmt, mfaAbgemeldet }
}

export type Sitzung = ReturnType<typeof useSitzung>
