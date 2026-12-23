// Welches Konto dieser Tab bedient — und die Sperre, wenn das Cookie inzwischen
// einem anderen gehört.
//
// Die Sitzung ist EIN httpOnly-Cookie je API-Origin. Meldet sich im selben
// Browser ein zweites Konto an (anderer Mandant im Nachbar-Tab), gilt das
// Cookie ab da für alle Tabs. Der erste Tab zeigte weiter Namen, Logo und
// Farben seines Mandanten (Branding kommt über den Slug, nicht über die
// Sitzung), las und schrieb aber im Mandanten des neuen Kontos — Staging
// 04.12.2026: Offerte unter «Storen Steiner» angelegt, PDF mit dem Briefkopf
// von «Gehlhaar GmbH Test».
//
// Deshalb schickt der Client das Konto aus seinem letzten /pwa/me mit
// (Header X-Werkora-Konto). Der Server vergleicht es mit der Sitzung und
// antwortet bei Abweichung mit 409 `konto_gewechselt`, bevor er etwas tut
// (agents/routers/_guard_sitzung.py). Der Tab lädt dann neu und zeigt das
// Konto, das wirklich angemeldet ist.
//
// Gesendet wird erst, wenn /pwa/me `konto_pruefung: true` meldet: ein neuer
// Request-Header braucht die CORS-Freigabe des Servers — liefe diese App vor
// einem Backend ohne Freigabe, scheiterte sonst jeder Request am Preflight.

export const KONTO_HEADER = 'X-Werkora-Konto'
export const KONTO_GEWECHSELT = 'konto_gewechselt'

let erwartet: string | null = null
let wechselGemeldet = false
let waechterAktiv = false
let nachfragen: (() => void) | null = null

export function erwartetesKonto(): string | null {
  return erwartet
}

/** Darf wartende Arbeit dieses Kontos jetzt raus? Nein, sobald der Tab ein anderes
 *  bedient — ein laufender Abgleich überlebt sonst den Wechsel der Anmeldung. */
export function sitzungPasstZu(userId: string): boolean {
  return erwartet === null || erwartet === userId
}

/** Aus /pwa/me: dieses Konto bedient der Tab ab jetzt. `pruefe` fragt den
 *  Server erneut (getMe) — der Wächter ruft es, wenn ein anderer Tab sich anmeldet. */
export function merkeKonto(
  authorizedUserId: string | null | undefined, serverPrueft: boolean, pruefe?: () => void,
) {
  erwartet = serverPrueft && authorizedUserId ? authorizedUserId : null
  if (pruefe) nachfragen = pruefe
  if (erwartet) installiereWaechter()
}

/** Vor Login/Logout: die Sitzung dieses Tabs wechselt gleich selbst. */
export function vergissKonto() {
  erwartet = null
}

/** Header für einen Request an `path` — leer, solange kein Konto feststeht. */
export function kontoHeader(path: string): Record<string, string> {
  if (!erwartet || path.startsWith('/pwa/auth/')) return {}
  return { [KONTO_HEADER]: erwartet }
}

/** Antwort des Servers auswerten: 409 `konto_gewechselt` → Hinweis und neu laden. */
export function meldeKontoWechsel(status: number, code: string | undefined, text?: string) {
  if (status !== 409 || code !== KONTO_GEWECHSELT || wechselGemeldet) return
  wechselGemeldet = true
  try {
    window.alert(text || 'In diesem Browser hat sich inzwischen ein anderes Konto angemeldet. Die Seite wird neu geladen.')
  } finally {
    window.location.reload()
  }
}

// Meldet sich in einem anderen Tab jemand an (er schreibt Slug bzw. Konto in
// den localStorage), fragt dieser Tab sofort nach — nicht erst beim nächsten
// Klick. /pwa/me trägt den Header, der Server sagt 409, und der Tab lädt neu.
function installiereWaechter() {
  if (waechterAktiv || typeof window === 'undefined') return
  waechterAktiv = true
  window.addEventListener('storage', (e: StorageEvent) => {
    if (!erwartet || e.key === null || e.newValue === e.oldValue) return
    if (!/^(tenantSlug|authorizedUserId)/.test(e.key)) return
    nachfragen?.()
  })
}

/** Nur für Tests. */
export function _zuruecksetzen() {
  erwartet = null
  wechselGemeldet = false
}
