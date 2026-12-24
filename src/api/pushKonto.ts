/**
 * Push am geteilten Gerät: das Abo gehört dem angemeldeten Konto, nicht dem Gerät —
 * docs/specs/sicherheits-audit-2026-11.md §5.3.5.
 *
 * Bis 2026-12 überlebte es das Abmelden: am Werkhof-Tablet bekam der Nachfolger die
 * Pushes des Vorgängers. Jetzt löst das Abmelden das Gerät, und jede bestätigte
 * Anmeldung gleicht ab. Damit niemand seine Pushes nach einem Abmelden neu
 * einschalten muss, merkt sich das Gerät je Konto den Wunsch:
 *
 * - `push-an:<userId>` — dieses Konto will hier Pushes. Bleibt beim Abmelden stehen.
 * - `push-geraet`      — Konto, auf das das Abo des Browsers gerade läuft.
 *
 * Die Betreiber-Seite ruft davon nichts auf (eigene Origin, `enablePush('admin')`):
 * ohne `push-geraet` lässt `loesePush` ihr Abo in Ruhe.
 */
import { disablePush, enablePush, pushSupported } from './push'

export const PUSH_WUNSCH_PREFIX = 'push-an:'
export const PUSH_GERAET_KEY = 'push-geraet'

/** Das Abmelden wartet höchstens so lange auf das Abo (`serviceWorker.ready` kann ewig hängen). */
const LOESEN_MAX_MS = 4000

async function browserAbo(): Promise<PushSubscription | null> {
  return (await navigator.serviceWorker.ready).pushManager.getSubscription()
}

export async function schaltePushEin(userId: string): Promise<void> {
  await enablePush()
  localStorage.setItem(PUSH_WUNSCH_PREFIX + userId, '1')
  localStorage.setItem(PUSH_GERAET_KEY, userId)
}

export async function schaltePushAus(userId: string): Promise<void> {
  localStorage.removeItem(PUSH_WUNSCH_PREFIX + userId)
  await disablePush()
  localStorage.removeItem(PUSH_GERAET_KEY)
}

/** Vor dem Server-Logout: das Gerät hört auf, Pushes dieses Kontos zu empfangen.
 *  Wirft nie und hält das Abmelden nie auf. */
export async function loesePush(): Promise<void> {
  if (!localStorage.getItem(PUSH_GERAET_KEY) || !pushSupported()) return
  const loesen = (async () => {
    await disablePush()
    // Hängt das Abo noch am Browser, bleibt der Vermerk stehen — dann räumt es der
    // Abgleich bei der nächsten Anmeldung.
    if (!await browserAbo()) localStorage.removeItem(PUSH_GERAET_KEY)
  })().catch(() => {})
  await Promise.race([loesen, new Promise(r => setTimeout(r, LOESEN_MAX_MS))])
}

/**
 * Nach jeder bestätigten Anmeldung (`/pwa/me` vom Server): passt das Abo dieses
 * Geräts zum Konto? Fängt auch die abgelaufene Sitzung ab, bei der niemand mehr
 * abmelden konnte. Scheitert ein Schritt, versucht es der nächste Start nochmals.
 *
 * `neuAngemeldet`: das eigene Abo nochmals melden. «Benutzer sperren» und «Gerät
 * abmelden» löschen es auf dem Server, ohne dass dieses Gerät davon weiss.
 */
export async function gleichePushAb(userId: string, neuAngemeldet = false): Promise<void> {
  if (!pushSupported() || Notification.permission !== 'granted') return
  const geraet = localStorage.getItem(PUSH_GERAET_KEY)
  if (geraet === userId && !neuAngemeldet) return
  try {
    const abo = await browserAbo()
    const gewollt = localStorage.getItem(PUSH_WUNSCH_PREFIX + userId) !== null
    // Abo ohne Vermerk = aus der Zeit vor dieser Regel, Besitzer unbekannt. Es geht an
    // das angemeldete Konto über (der Server führt je Gerät eine Zeile): am eigenen
    // Handy ändert das nichts, am Tablet hören die Pushes des Vorgängers auf.
    if (gewollt || (abo && !geraet)) {
      await schaltePushEin(userId)
    } else {
      // Abo eines anderen Kontos. Dessen Zeile darf der Server uns nicht löschen
      // lassen; ohne Browser-Abo läuft sie ins 410 und wird beim Versand geräumt.
      await abo?.unsubscribe()
      localStorage.removeItem(PUSH_GERAET_KEY)
    }
  } catch {
    // Netz weg, Push-Dienst nicht erreichbar, Server ohne VAPID.
  }
}
