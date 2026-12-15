import type { HealthStatusResponse } from '../../api/serviceHealth'
import { ohneMessung, SERVICE_LABELS } from './serviceStatusMessung'

// Die drei, die die Probe immer prüft — die Websites nur, wo ihre URL gesetzt ist.
const KERN = ['railway', 'supabase', 'mistral'] as const

export default function OverallBanner({ data }: { data: HealthStatusResponse }) {
  const services = Object.values(data.services)
  const ohne = KERN.filter(k => ohneMessung(data.services[k]))
  // Ohne Messwert darf das Banner nicht «betriebsbereit» sagen. Auf Staging der
  // Normalfall: die Probe schreibt nur in die Produktionsdatenbank
  // (docs/specs/staging-db-trennung.md §14 Frage 6).
  if (ohne.length === KERN.length) {
    return (
      <div className="svc-banner svc-banner-warn">
        <div className="svc-banner-icon">i</div>
        <div>
          <div className="svc-banner-title">Keine Messwerte in dieser Umgebung</div>
          <div className="svc-banner-sub">Die Probe misst nur Produktion — auf Staging bleibt diese Übersicht deshalb leer. In Produktion heisst es: Probe-Cron läuft nicht.</div>
        </div>
      </div>
    )
  }
  const staleCount = services.filter(s => s.latest?.is_stale === true).length
  const downCount = services.filter(s => s.latest?.status === 'down' && !s.latest?.is_stale).length
  const slowCount = services.filter(s => s.latest?.status === 'slow' && !s.latest?.is_stale).length

  // Stale geht vor down/slow: wenn der Probe nicht läuft, sind die Status-Werte
  // veraltet und nicht verlässlich — kein Sinn "down" zu melden.
  if (staleCount > 0) {
    return (
      <div className="svc-banner svc-banner-warn">
        <div className="svc-banner-icon">!</div>
        <div>
          <div className="svc-banner-title">Probe-Cron ausgefallen</div>
          <div className="svc-banner-sub">Letzter Check vor &gt;10 Min — Service-Status nicht aktuell. Railway-Cron prüfen.</div>
        </div>
      </div>
    )
  }
  if (downCount > 0) {
    return (
      <div className="svc-banner svc-banner-bad">
        <div className="svc-banner-icon">!</div>
        <div>
          <div className="svc-banner-title">Störung erkannt</div>
          <div className="svc-banner-sub">{downCount} Service{downCount > 1 ? 's' : ''} offline</div>
        </div>
      </div>
    )
  }
  if (slowCount > 0) {
    return (
      <div className="svc-banner svc-banner-warn">
        <div className="svc-banner-icon">!</div>
        <div>
          <div className="svc-banner-title">Eingeschränkte Leistung</div>
          <div className="svc-banner-sub">{slowCount} Service{slowCount > 1 ? 's' : ''} reagiert verzögert</div>
        </div>
      </div>
    )
  }
  if (ohne.length > 0) {
    return (
      <div className="svc-banner svc-banner-warn">
        <div className="svc-banner-icon">!</div>
        <div>
          <div className="svc-banner-title">Nicht alle Dienste gemessen</div>
          <div className="svc-banner-sub">Ohne Check: {ohne.map(k => SERVICE_LABELS[k]).join(', ')}</div>
        </div>
      </div>
    )
  }
  return (
    <div className="svc-banner svc-banner-ok">
      <div className="svc-banner-icon">✓</div>
      <div>
        <div className="svc-banner-title">Alle Systeme betriebsbereit</div>
        <div className="svc-banner-sub">Letzter Check vor wenigen Minuten · automatisches Refresh alle 60 Sek</div>
      </div>
    </div>
  )
}
