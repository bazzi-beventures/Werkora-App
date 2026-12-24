/**
 * App-Sperre fürs Büro: wann sie greift und womit sie aufgeht (Beta `app_sperre`,
 * docs/specs/sicherheits-audit-2026-11.md §5.3.3). Nicht zu verwechseln mit der Sperre
 * der Betreiber-Seite (adminSite/AppSperre.tsx), die eine neue Sitzung ausstellt.
 *
 * Sie schützt das liegen gebliebene Handy, nicht das Konto: die Sitzung bleibt, und
 * geprüft wird der Fingerabdruck im Gerät, nicht am Server. Darum geht sie auch im
 * Funkloch auf. Was der Server weiss (Passkeys des Kontos, Passwort), liefert
 * agents/routers/app_sperre.py.
 */
import type { UserInfo } from '../api/auth'
import { apiFetch } from '../api/client'
import type { Antwort } from '../api/generated'
import { isFeatureEnabled } from '../api/modules'
import { SK } from '../api/storageKeys'
import { b64urlToBuffer } from '../auth/webauthn'
import { isAdminRole } from '../shared/roles'

/** So lange darf die App weg sein, bevor sie sperrt. */
export const SPERRE_NACH_MS = 15 * 60_000

type Wege = Antwort<'AppSperreWege'>

interface Stand extends Partial<Wege> {
  konto: string
  /** Wann die App zuletzt offen und entsperrt war (Wanduhr: iOS friert Timer ein). */
  zuletzt: number
}

function lies(konto: string): Stand | null {
  try {
    const s = JSON.parse(localStorage.getItem(SK.APP_SPERRE) ?? 'null') as Stand | null
    return s && s.konto === konto && typeof s.zuletzt === 'number' ? s : null
  } catch {
    return null
  }
}

function schreib(konto: string, neu: Partial<Stand>): void {
  try {
    localStorage.setItem(SK.APP_SPERRE, JSON.stringify({ zuletzt: Date.now(), ...lies(konto), ...neu, konto }))
  } catch { /* voller Speicher: dann sperrt die App nach einem Neustart nicht */ }
}

/** Handy oder Tablet. Am Computer sperrt das Betriebssystem, und ein Büro-Reiter liegt
 *  den halben Tag im Hintergrund. */
function istHandgeraet(): boolean {
  return typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches
}

export function sperreGilt(user: UserInfo | null): user is UserInfo {
  return !!user && isAdminRole(user.role) && isFeatureEnabled(user, 'app_sperre') && istHandgeraet()
}

/** Zu lange weg? Auch eine zurückgestellte Uhr zählt. Ohne Eintrag (frisch angemeldet,
 *  Sperre eben eingeschaltet) nicht. */
export function zuLangeWeg(konto: string): boolean {
  const s = lies(konto)
  return !!s && Math.abs(Date.now() - s.zuletzt) >= SPERRE_NACH_MS
}

export function merkeNutzung(konto: string): void {
  schreib(konto, { zuletzt: Date.now() })
}

/** Passkeys des Kontos holen und fürs Funkloch behalten. Wirft nie. */
export async function holeWege(konto: string): Promise<void> {
  try {
    const { rp_id, passkeys } = await apiFetch<Wege>('/pwa/app-sperre')
    // Nur nachtragen: ohne Eintrag ist das Konto inzwischen abgemeldet.
    if (lies(konto)) schreib(konto, { rp_id, passkeys })
  } catch { /* ohne Netz gilt der gemerkte Stand */ }
}

export function hatPasskeys(konto: string): boolean {
  return !!lies(konto)?.passkeys?.length
}

/** Wurde ein Passkey dieses Kontos auf DIESEM Gerät eingerichtet? Nur dann fragt die
 *  Sperre von selbst — sonst ginge bei jedem Öffnen ein QR-Code auf. */
export function passkeyHier(konto: string): boolean {
  return hatPasskeys(konto) && localStorage.getItem(SK.AUTHORIZED_USER_ID) === konto
}

/** Fingerabdruck oder Face ID im Gerät. Wirft, wenn er nicht zustande kommt. */
export async function entsperreMitPasskey(konto: string): Promise<void> {
  const { rp_id, passkeys = [] } = lies(konto) ?? {}
  const cred = await navigator.credentials.get({
    publicKey: {
      challenge: crypto.getRandomValues(new Uint8Array(32)),
      rpId: rp_id,
      allowCredentials: passkeys.map(id => ({ type: 'public-key' as const, id: b64urlToBuffer(id) })),
      userVerification: 'required',
      timeout: 60_000,
    },
  })
  if (!cred || !passkeys.includes(cred.id)) throw new Error('fremder_passkey')
}

export async function entsperreMitPasswort(passwort: string): Promise<void> {
  await apiFetch<Antwort<'Erledigt'>>('/pwa/app-sperre/passwort', {
    method: 'POST', body: JSON.stringify({ passwort }),
  })
}
