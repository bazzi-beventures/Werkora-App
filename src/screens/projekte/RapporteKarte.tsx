import type { ProjectReport } from '../../api/chat'
import SignaturePad from '../../chat/SignaturePad'
import { fmtTag } from '../../admin/utils/format'
import { GesamtrapportAuswahl } from './GesamtrapportAuswahl'
import { rapportRechte, zeigeGesamtrapportKnopf } from './rapportRegeln'
import type { RapportAktionen } from './useRapportAktionen'

// Rapporte des Projekts — was auf diesem Auftrag bereits erfasst wurde, inkl. der
// Einträge von Kollegen (sonst schreibt der zweite Mann denselben Tag nochmals). Das
// PDF holt der Server zugriffsgeprüft. Löschen nur beim eigenen Rapport und solange
// ohne Unterschrift und ohne Rechnung — der Server prüft dieselben Regeln nochmals.
// Aus ProjekteScreen.tsx gezogen (tech-schulden-2026-12.md §6 Charge U Punkt 3).

const OFFLINE_DOWNLOAD_HINT = 'Herunterladen braucht eine Internetverbindung.'

interface Props {
  reports: ProjectReport[]
  bundleable: ProjectReport[]
  teilrapportEnabled: boolean
  online: boolean
  aktionen: RapportAktionen
  onLoggedOut: () => void
}

export function RapporteKarte({ reports, bundleable, teilrapportEnabled, online, aktionen, onLoggedOut }: Props) {
  const {
    openingReportId, signingReportId, markingPartialId, dissolvingId, deletingReportId,
    aggregateSelection,
  } = aktionen
  return (
    <div className="projekte-detail-card">
      <div className="projekte-detail-title">Rapporte</div>

      <GesamtrapportAuswahl
        bundleable={bundleable}
        knopfZeigen={teilrapportEnabled && aggregateSelection === null && zeigeGesamtrapportKnopf(bundleable)}
        aktionen={aktionen}
      />

      {reports.map(r => {
        const { status, canDelete, canSign, canDissolve, canAddNext } = rapportRechte(r, teilrapportEnabled)
        return (
          <div key={r.id}>
          <div
            style={{
              display: 'flex', alignItems: 'flex-start', gap: 10,
              padding: '8px 0', borderTop: '1px solid var(--border, #e5e7eb)',
            }}
          >
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 14, fontWeight: 600 }}>
                {fmtTag(r.report_date)}
                <span style={{
                  marginLeft: 8, fontSize: 12, fontWeight: 500,
                  color: status.tone === 'warn'
                    ? 'var(--accent-amber)'
                    : 'var(--text-muted, #71717a)',
                }}>
                  {status.text}
                </span>
              </div>
              <div style={{ fontSize: 12, color: 'var(--text-muted, #71717a)', marginTop: 1 }}>
                {r.is_own ? 'von dir erfasst' : (r.created_by || 'Kollege')}
              </div>
              {r.description && (
                <div style={{ fontSize: 13, color: 'var(--text-muted, #71717a)', whiteSpace: 'pre-wrap' }}>
                  {r.description}
                </div>
              )}
            </div>
            <div style={{ flexShrink: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
              <button
                type="button"
                onClick={() => void aktionen.openPdf(r)}
                // Das PDF baut der Server bei jedem Aufruf neu — offline
                // gibt es nichts zu öffnen, also gar nicht erst anbieten.
                disabled={openingReportId === r.id || !online}
                title={online ? undefined : OFFLINE_DOWNLOAD_HINT}
                style={{
                  padding: '6px 10px', borderRadius: 'var(--radius-sm)',
                  border: '1px solid var(--accent)', background: 'transparent',
                  color: 'var(--accent)', fontSize: 13, fontWeight: 600,
                  opacity: online ? 1 : 0.5,
                  cursor: openingReportId === r.id || !online ? 'default' : 'pointer',
                }}
              >
                {openingReportId === r.id ? '…' : '📄 Ansehen'}
              </button>
              {canSign && signingReportId !== r.id && (
                <button
                  type="button"
                  onClick={() => aktionen.setSigningReportId(r.id)}
                  style={{
                    padding: '6px 10px', borderRadius: 'var(--radius-sm)',
                    border: '1px solid var(--accent-green, #16a34a)', background: 'transparent',
                    color: 'var(--accent-green, #16a34a)', fontSize: 13, fontWeight: 600,
                    cursor: 'pointer', whiteSpace: 'nowrap',
                  }}
                >
                  ✍️ Unterschrift
                </button>
              )}
              {canAddNext && (
                <button
                  type="button"
                  onClick={() => void aktionen.addNextEinsatz(r)}
                  disabled={markingPartialId === r.id}
                  title={r.is_partial
                    ? 'Noch einen Einsatz auf dieser Baustelle erfassen'
                    : 'Mehrtägige Baustelle: diesen Rapport in die Serie aufnehmen und den nächsten Einsatz erfassen'}
                  style={{
                    padding: '6px 10px', borderRadius: 'var(--radius-sm)',
                    border: '1px solid var(--accent)', background: 'transparent',
                    color: 'var(--accent)', fontSize: 13, fontWeight: 600,
                    cursor: markingPartialId === r.id ? 'default' : 'pointer',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {markingPartialId === r.id ? '…' : '➕ Weiterer Einsatz'}
                </button>
              )}
              {canDissolve && (
                <button
                  type="button"
                  onClick={() => void aktionen.dissolve(r)}
                  disabled={dissolvingId === r.id}
                  style={{
                    padding: '6px 10px', borderRadius: 'var(--radius-sm)',
                    border: '1px solid var(--text-muted, #71717a)', background: 'transparent',
                    color: 'var(--text-muted, #71717a)', fontSize: 13, fontWeight: 600,
                    cursor: dissolvingId === r.id ? 'default' : 'pointer',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {dissolvingId === r.id ? '…' : 'Bündelung auflösen'}
                </button>
              )}
              {canDelete && (
                <button
                  type="button"
                  onClick={() => void aktionen.deleteOwn(r)}
                  disabled={deletingReportId === r.id}
                  style={{
                    padding: '6px 10px', borderRadius: 'var(--radius-sm)',
                    border: '1px solid #e53e3e', background: 'transparent',
                    color: '#e53e3e', fontSize: 13, fontWeight: 600,
                    cursor: deletingReportId === r.id ? 'default' : 'pointer',
                  }}
                >
                  {deletingReportId === r.id ? '…' : 'Löschen'}
                </button>
              )}
            </div>
          </div>
          {signingReportId === r.id && (
            <SignaturePad
              reportId={r.id}
              skipLabel="Abbrechen"
              onDone={(justSigned) => aktionen.unterschriftFertig(r.id, justSigned)}
              onLoggedOut={onLoggedOut}
            />
          )}
          </div>
        )
      })}
    </div>
  )
}
