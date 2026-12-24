import { apiFetch } from './client'
import { clearOfflinePackages } from './offlineStore'
import { resetConnectionHealth } from './connectionHealth'
import { loesePush } from './pushKonto'
import { clearApiCache } from './swCache'
import { setClientUpdateUrgent } from './reloadGuard'
import { clearStartSnapshots } from './startSnapshot'
import { merkeKonto } from './sitzungsKonto'
import { SK } from './storageKeys'

export interface UserInfo {
  authorized_user_id: string
  username: string | null
  display_name: string
  email: string | null
  staff_id: string | null
  staff_name: string
  tenant_id: string
  role: string
  consent_version: string | null
  consent_required: boolean
  enabled_modules: string[]
  /** Arbeitet dieses Konto FÜR die Plattform (`werkora`/`werkora_test`) oder IN
   *  einem Kundenbetrieb? Daran hängt der Bereich «Rechnungen» der
   *  Betreiber-Seite (docs/specs/admin-werkora-ch.md §8.3). Der Server
   *  entscheidet es am Slug — das Frontend kennt die Slugs nicht. */
  betreiber_mandant?: boolean
  feature_flags?: Record<string, Record<string, unknown>>
  /** Sieht dieses Konto Features der Stufe «Beta»? (docs/specs/beta-tester.md)
   *  WAS es sieht, zählt die App nicht auf — das sagt der Betreiber seinen
   *  Testern direkt (Spec-Header, Entscheid 3). */
  beta_tester?: boolean
  /** Die dem Konto zugeteilte offene Zählung — oder `null`. Sie ist zugleich
   *  die Berechtigung und der Einstieg: Ein Lagerist mit Rolle `user` sieht die
   *  Inventur-Kachel, sobald ihm eine Tranche gehört, und sonst nie
   *  (docs/specs/rollierende-inventur.md §6.5). */
  /** Zusatzrechte neben der Rolle (docs/specs/ferien-freigabe-recht.md). */
  permissions?: string[]
  /** Darf dieses Konto Ferienanträge entscheiden? Vom Server fertig gerechnet
   *  (Rolle, Recht, Modus, Beta) — die App rechnet es nicht nach. */
  absence_approver?: boolean
  /** Darf Zeitkorrekturen entscheiden / sieht «Einstellungen» (Wochenplan,
   *  Jahresabschluss) — vom Server gerechnet (docs/specs/zeit-verwalten-recht.md). */
  correction_approver?: boolean
  zeit_einstellungen?: boolean
  /** Dringendes App-Update: eine wartende Version greift bei der nächsten
   *  Rückkehr in die App ohne die 30 Minuten (docs/specs/pwa-neuladen.md §3.1). */
  client_update_urgent?: boolean
  inventur_offen?: {
    count_id: string
    title: string | null
    due_on: string | null
    offen: number
    ueberfaellig: boolean
  } | null
  /** MFA des Betreiber-Kontos (docs/specs/betreiber-mfa.md) — nur für
   *  `superadmin`, sonst `null`. `pflicht && !bestaetigt` heisst: diese Sitzung
   *  kommt nur an die Bestätigung, jede andere Route antwortet 403. */
  mfa?: { pflicht: boolean; bestaetigt: boolean; methode: string | null } | null
  /** Werkzeuge der Servicebegleitung, die dieses Konto sieht — Modul, Betatest und
   *  Schalter des Werkzeugs schon verrechnet (docs/specs/servicebegleitung.md §4.2). */
  service_werkzeuge?: string[]
  /** Server prüft das mitgeschickte Konto (X-Werkora-Konto, api/sitzungsKonto.ts). */
  konto_pruefung?: boolean
}

export async function getMe(): Promise<UserInfo> {
  const me = await apiFetch<UserInfo>('/pwa/me')
  // Dringendes App-Update (docs/specs/pwa-neuladen.md §3.1) — hier, weil jede
  // App ihr /pwa/me über diese eine Funktion holt.
  setClientUpdateUrgent(me?.client_update_urgent === true)
  // Ab hier schickt der Client dieses Konto mit; ein anderes Cookie (Anmeldung
  // im Nachbar-Tab) lehnt der Server mit 409 ab (api/sitzungsKonto.ts).
  bedieneKonto(me)
  return me
}

/** Der Tab arbeitet ab jetzt für dieses Konto. Auch beim Start aus dem Snapshot
 *  nötig (rahmen/useSitzung.ts): ohne Netz weiss die App nicht, ob das Cookie
 *  inzwischen jemand anderem gehört — so fragt sie es bei jedem Request mit. */
export function bedieneKonto(me: UserInfo | null): void {
  merkeKonto(me?.authorized_user_id, me?.konto_pruefung === true, () => { void getMe().catch(() => {}) })
}

/**
 * Räumt, was das Gerät über das bisherige Konto weiss — beim Abmelden und bei
 * abgelaufener Sitzung (rahmen/useSitzung.ts). Unversandte Arbeit (Warteschlangen,
 * angefangene Rapporte) bleibt: sie trägt ihr Konto im Schlüssel und wartet darauf.
 */
export async function raeumeKontoReste(): Promise<void> {
  // Das Offline-Lesepaket hängt am Gerät, nicht an der Session, und der Werkhof
  // teilt sich ein Tablet.
  clearOfflinePackages()
  // Ebenso der Start-Snapshot (/pwa/me + Branding, api/startSnapshot.ts).
  clearStartSnapshots()
  // Und der Stand der App-Sperre (rahmen/bueroSperre.ts).
  localStorage.removeItem(SK.APP_SPERRE)
  // Der nächste Monteur am Werkhof-Tablet soll nicht die Netzgeschichte des
  // vorherigen erben — sonst bekäme er das Offline-Formular angeboten, weil
  // jemand anderes vor einer Minute im Funkloch stand.
  resetConnectionHealth()
  // Gecachte Antworten des Service-Workers.
  await clearApiCache()
}

export async function logout(): Promise<void> {
  // Zuerst: das Push-Abo löscht der Server nur, solange die Sitzung gilt.
  await loesePush()
  try {
    await apiFetch('/pwa/auth/logout', { method: 'POST' })
  } finally {
    // Auch wenn der Server-Logout fehlschlägt (offline).
    await raeumeKontoReste()
  }
}

export async function acceptConsent(): Promise<void> {
  await apiFetch('/pwa/auth/accept-consent', { method: 'POST' })
}

export interface TenantInfo {
  name: string
  brand_color: string
  brand_color_dark: string
  logo_url: string
  logo_url_dark: string
  canton: string
}

export async function getTenantInfo(tenantSlug: string): Promise<TenantInfo> {
  return apiFetch<TenantInfo>(`/pwa/tenant-info?tenant_slug=${encodeURIComponent(tenantSlug)}`)
}
