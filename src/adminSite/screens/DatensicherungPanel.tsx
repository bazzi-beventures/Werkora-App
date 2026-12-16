import { useQuery } from '@tanstack/react-query'
import { DatensicherungLage, getDatensicherungLage } from '../../api/serviceHealth'
import { queryClient } from '../../shared/queryClient'
import { laufText, tag } from './datensicherungLage'

/**
 * Kunden-Datensicherung im Service-Status (docs/specs/datensicherung-v3.md §5.11).
 *
 * Rot bei einem Lauf, der nach drei Versuchen scheiterte, oder einer Meldung des
 * Pfad-Schutzes; gelb bei einem anderen Fehlschlag, fehlenden Dateien oder einem
 * Auftrag, der länger als 30 Minuten wartet. Die Regel steht in
 * services/backup_lage.py, hier wird nur angezeigt. Ohne Namen und Pfade.
 */

const AMPEL: Record<string, { klasse: string; icon: string; titel: string }> = {
  gruen: { klasse: 'svc-banner-ok', icon: '✓', titel: 'Alles in Ordnung' },
  gelb: { klasse: 'svc-banner-warn', icon: '!', titel: 'Im Auge behalten' },
  rot: { klasse: 'svc-banner-bad', icon: '!', titel: 'Jetzt hinschauen' },
}

const BADGE: Record<string, { text: string; bg: string; fg: string }> = {
  gruen: { text: 'GRÜN', bg: 'var(--success-soft)', fg: 'var(--success)' },
  gelb: { text: 'GELB', bg: 'var(--warning-soft)', fg: 'var(--warning-ink)' },
  rot: { text: 'ROT', bg: 'var(--danger-soft)', fg: 'var(--danger-ink)' },
}

/** Die Ansicht ohne Laden — rein, damit testbar. */
export function DatensicherungAnsicht({ data }: { data: DatensicherungLage }) {
  if (data.status !== 'ok' || !data.ampel) {
    return (
      <div style={{ padding: 16, color: 'var(--warning-ink)', background: 'var(--warning-soft)', borderRadius: 'var(--radius-sm)', fontSize: 13 }}>
        Datensicherung nicht lesbar.
      </div>
    )
  }
  const a = AMPEL[data.ampel] ?? AMPEL.gelb
  const mandanten = data.mandanten ?? []
  return (
    <>
      <div className={`svc-banner ${a.klasse}`} data-testid="datensicherung-ampel" data-ampel={data.ampel}>
        <div className="svc-banner-icon">{a.icon}</div>
        <div>
          <div className="svc-banner-title">Datensicherung: {a.titel}</div>
          <div className="svc-banner-sub">Letzter Lauf und letztes abgeholtes Vollbackup je Betrieb (90 Tage).</div>
        </div>
      </div>
      {mandanten.length === 0
        ? <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>Kein Betrieb mit dem Modul.</div>
        : (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Betrieb</th>
                  <th>Ampel</th>
                  <th>Letzter Lauf</th>
                  <th>Vollbackup abgeholt</th>
                  <th style={{ textAlign: 'right' }}>Wartend</th>
                  <th style={{ textAlign: 'right' }} title="Meldungen des Pfad-Schutzes, 7 Tage">Fremde Pfade</th>
                </tr>
              </thead>
              <tbody>
                {mandanten.map(m => {
                  const b = BADGE[m.ampel] ?? BADGE.gelb
                  return (
                    <tr key={m.slug}>
                      <td className="primary">{m.slug}{!m.modul && ' (Modul aus)'}</td>
                      <td>
                        <span className="svc-badge" style={{ background: b.bg, color: b.fg }}><span className="svc-badge-dot" />{b.text}</span>
                      </td>
                      <td>{laufText(m)}</td>
                      <td>{tag(m.letztes_vollbackup_abgeholt)}</td>
                      <td style={{ textAlign: 'right' }}>{m.wartend}</td>
                      <td style={{ textAlign: 'right' }}>{m.fremde_pfade}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
    </>
  )
}

export default function DatensicherungPanel() {
  const { data, error } = useQuery({
    queryKey: ['service-status', 'datensicherung'],
    queryFn: getDatensicherungLage,
    refetchInterval: 60_000,
    refetchIntervalInBackground: false,
  }, queryClient)

  return (
    <div style={{ marginTop: 28 }} data-testid="datensicherung-panel">
      <div style={{ marginBottom: 14 }}>
        <div style={{ fontSize: 15, fontWeight: 600, color: 'var(--text-strong)', letterSpacing: '-0.01em' }}>
          Datensicherung der Betriebe
        </div>
        <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
          Manuelles Backup im Admin · je Betrieb · ohne Namen und Pfade
        </div>
      </div>
      {error && (
        <div style={{ padding: 16, color: 'var(--danger-ink)', background: 'var(--danger-soft)', borderRadius: 'var(--radius-sm)' }}>
          {error instanceof Error ? error.message : 'Fehler beim Laden'}
        </div>
      )}
      {!error && data && <DatensicherungAnsicht data={data} />}
      {!error && !data && <div className="admin-loading"><div className="kpi-admin-spinner" />Lädt…</div>}
    </div>
  )
}
