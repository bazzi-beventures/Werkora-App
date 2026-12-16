import { apiFetch } from './client'
import type { Antwort } from './generated'

// web_*: die beiden Websites, nur wo die Probe deren URL kennt (tools/health_probe.py).
export type WebsiteName = 'web_app' | 'web_admin'
export type ServiceName = 'railway' | 'supabase' | 'mistral' | WebsiteName
export type ServiceStatus = 'ok' | 'down' | 'slow'

export interface LatestCheck {
  checked_at: string
  status: ServiceStatus
  response_ms: number | null
  http_status: number | null
  error: string | null
  is_stale?: boolean  // true wenn checked_at älter als ~10min — Probe-Cron tot
}

export interface UptimeStats {
  checks: number
  ok: number
  uptime_pct: number
  avg_ms: number | null
}

export interface ServiceHealth {
  latest: LatestCheck | null
  uptime_24h: UptimeStats
  uptime_7d: UptimeStats
}

export interface HealthStatusResponse {
  // web_* fehlen bei einem Backend vor 20261213 — darum optional.
  services: Record<Exclude<ServiceName, WebsiteName>, ServiceHealth> & Partial<Record<WebsiteName, ServiceHealth>>
}

export async function getHealthStatus(): Promise<HealthStatusResponse> {
  return apiFetch<HealthStatusResponse>('/pwa/superadmin/health/status')
}

export interface DayUptime {
  uptime_pct: number
  checks: number
  avg_ms: number | null
}

export interface HistoryDay {
  day: string  // YYYY-MM-DD
  railway: DayUptime | null
  supabase: DayUptime | null
  mistral: DayUptime | null
  web_app?: DayUptime | null
  web_admin?: DayUptime | null
}

export interface HealthHistoryResponse {
  days: HistoryDay[]
}

export async function getHealthHistory(days = 90): Promise<HealthHistoryResponse> {
  return apiFetch<HealthHistoryResponse>(`/pwa/superadmin/health/history?days=${days}`)
}

// Migrationsstand (docs/specs/migrations-runner.md §6.3). Nur Versionen und
// Metadaten — der Endpunkt liefert nie Dateiinhalte.
export type MigrationGateStatus = 'aktuell' | 'fehlend' | 'unbekannt' | 'nicht_lesbar'

export interface MigrationRun {
  version: string
  applied_at: string | null
  applied_by: string | null
  snapshot: string | null
}

export interface MigrationStatus {
  status: MigrationGateStatus
  erwartet: number
  angewandt: number | null
  baseline: number | null
  fehlend: string[]
  letzte: MigrationRun[]
}

export async function getMigrationStatus(): Promise<MigrationStatus> {
  return apiFetch<MigrationStatus>('/pwa/superadmin/health/migrations')
}

// Betreiber-Konten ohne MFA-Pflicht (docs/specs/betreiber-mfa.md §6.8) — nur
// Name und Mandant. `nicht_lesbar` statt «alle haben MFA», wenn es scheitert.
export interface MfaStatus {
  status: 'ok' | 'nicht_lesbar'
  konten: number
  ohne_mfa: { name: string; mandant: string }[]
}

export async function getMfaStatus(): Promise<MfaStatus> {
  return apiFetch<MfaStatus>('/pwa/superadmin/health/mfa')
}

// Routen-Messung (docs/specs/refactoring-wachstum.md §9): Dauer bis zur Antwort,
// Antwort-Bytes vor GZip und DB-Roundtrips je Route-Schablone — ohne Nutzer und
// Mandant. `nicht_lesbar` statt einer leeren Liste, wenn die Messung fehlt.
export interface RouteMetric {
  method: string
  route: string
  requests: number
  errors: number
  dauer_ms_avg: number | null
  dauer_ms_max: number | null
  bytes_sum: number
  bytes_avg: number | null
  bytes_max: number | null
  db_sum: number
  db_avg: number | null
  db_max: number | null
}

export type RouteMetricsResponse =
  | { status: 'nicht_lesbar'; days: number }
  | {
      status: 'ok'
      days: number
      routen: number
      requests: number
      errors: number
      bytes: number
      db: number
      min_requests: number
      langsamste: RouteMetric[]
      schwerste: RouteMetric[]
      abfragereichste: RouteMetric[]
    }

export async function getRouteMetrics(days = 7): Promise<RouteMetricsResponse> {
  return apiFetch<RouteMetricsResponse>(`/pwa/superadmin/health/routes?days=${days}`)
}

// Hintergrundläufe unter dem Job-Runner (docs/specs/refactoring-wachstum.md §3):
// letzter Lauf und Fehler je Job, dazu wer die Lease hält. Nur die Umgebung
// dieses Backends — Staging und Produktion haben je einen eigenen Runner.
export interface JobLauf {
  status: 'laeuft' | 'ok' | 'fehler'
  tenant_id: string | null
  due_at: string
  started_at?: string
  finished_at: string | null
  dauer_ms: number | null
  attempts?: number
  ergebnis?: Record<string, unknown> | null
  error: string | null
}

export interface JobUebersicht {
  name: string
  beschreibung: string
  plan: string
  je_mandant: boolean
  /** Takt-Job: Läufe ohne Wirkung zählen nicht — «0 Läufe» heisst «nichts zu tun». */
  still?: boolean
  laeufe: number
  fehler: number
  letzter: JobLauf | null
  letzter_fehler: Pick<JobLauf, 'tenant_id' | 'due_at' | 'finished_at' | 'error'> | null
}

export type JobsResponse =
  | { status: 'nicht_lesbar'; days: number }
  | {
      status: 'ok'
      days: number
      lease: { holder: string; expires_at: string; acquired_at: string } | null
      jobs: JobUebersicht[]
    }

export async function getJobs(days = 7): Promise<JobsResponse> {
  return apiFetch<JobsResponse>(`/pwa/superadmin/health/jobs?days=${days}`)
}

// Anmelde-Lage (docs/specs/sicherheits-audit-2026-11.md §5.4.6): Ampel,
// Abwehr-Zähler je Tag und Konten mit Fehlversuchen — ohne IP, ohne eingetippte
// Namen. `nicht_lesbar` statt leerer Listen, wenn die Datenbank nicht antwortet.
export type AnmeldeLage = Antwort<'AnmeldeLage'>
export type AnmeldeKonto = Antwort<'AnmeldeKonto'>

export async function getAnmeldeLage(days = 7): Promise<AnmeldeLage> {
  return apiFetch<AnmeldeLage>(`/pwa/superadmin/health/anmeldungen?days=${days}`)
}

// Rapport-Bot-Lage (docs/specs/rapport-bot-guardrails.md §6): Ampel je Betrieb
// (Verwerf-Quote, falsche Erfolgsmeldungen) und Summen je Zähler-Schlüssel —
// ohne Person, Text oder Projekt. `nicht_lesbar` statt leerer Listen.
export type RapportBotLage = Antwort<'RapportBotLage'>
export type RapportBotMandant = Antwort<'RapportBotMandant'>

export async function getRapportBotLage(days = 30): Promise<RapportBotLage> {
  return apiFetch<RapportBotLage>(`/pwa/superadmin/health/rapport-bot?days=${days}`)
}

// Kunden-Datensicherung (docs/specs/datensicherung-v3.md §5.11): Ampel je Betrieb,
// letzter Lauf, letztes abgeholtes Vollbackup, Warteschlange — ohne Namen und Pfade.
export type DatensicherungLage = Antwort<'DatensicherungLage'>
export type DatensicherungBetrieb = Antwort<'DatensicherungBetrieb'>

export async function getDatensicherungLage(): Promise<DatensicherungLage> {
  return apiFetch<DatensicherungLage>('/pwa/superadmin/health/datensicherung')
}
