import type { ServiceHealth, ServiceName } from '../../api/serviceHealth'

export const SERVICE_LABELS: Record<ServiceName, string> = {
  railway: 'Railway',
  supabase: 'Supabase',
  mistral: 'Mistral',
  web_app: 'App-Seite',
  web_admin: 'Admin-Seite',
}

/** Kein einziger Check — weder ein letzter Eintrag noch einer in 24 h. */
export function ohneMessung(s: ServiceHealth | undefined): boolean {
  return !s || (!s.latest && s.uptime_24h.checks === 0)
}
