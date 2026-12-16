// Statuskarte der Datensicherung, Teile «läuft» und «Abschlussbericht»
// (docs/specs/datensicherung-v3.md §5.1, §5.3). Aus DocumentBackupScreen
// herausgezogen, damit der Screen unter dem Grössen-Budget bleibt.

import { useState } from 'react'
import { DocumentBackupJob } from '../../api/admin'
import { berichtHinweis, warteschlangenText } from './backupBericht'

export function BackupLaeuft({ job, cancelling, onCancel }: {
  job: DocumentBackupJob
  cancelling: boolean
  onCancel: () => void
}) {
  const wartet = job.status === 'pending'
  const titel = job.cancel_requested ? 'Wird abgebrochen…' : wartet ? 'In der Warteschlange' : 'Export läuft…'
  const text = job.cancel_requested
    ? 'Der Abbruch wurde angefordert und greift nach dem aktuellen Teil.'
    : wartet
      ? (warteschlangenText(job.queue_position) ?? 'Der Export beginnt, sobald er an der Reihe ist.')
      : 'Die Dateien werden gepackt. Das kann je nach Menge einige Minuten dauern — du bekommst eine Push-Nachricht, sobald es fertig ist. Ein Neustart des Servers unterbricht den Export nicht, er setzt danach fort.'
  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, color: 'var(--text)' }}>
        <div className="kpi-admin-spinner" />
        <div>
          <div style={{ fontWeight: 600 }}>{titel}</div>
          <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>{text}</div>
        </div>
      </div>
      {!job.cancel_requested && (
        <button
          className="admin-btn admin-btn-secondary"
          onClick={onCancel}
          disabled={cancelling}
          style={{ marginTop: 16 }}
        >
          {cancelling ? 'Abbrechen…' : 'Export abbrechen'}
        </button>
      )}
    </div>
  )
}

/** Gelber Hinweis mit aufklappbarer Liste, wenn Dateien fehlten (§5.3). */
export function BackupBerichtHinweis({ job }: { job: DocumentBackupJob }) {
  const [offen, setOffen] = useState(false)
  const hinweis = berichtHinweis(job)
  if (!hinweis) return null
  const liste = job.bericht ?? []
  const mehr = (job.missing_count ?? 0) + (job.skipped_count ?? 0) - liste.length
  return (
    <div style={{
      background: 'var(--warning-soft)', color: 'var(--warning-ink)',
      border: '1px solid var(--warning)', borderRadius: 'var(--radius-md)',
      padding: '10px 12px', fontSize: 13, marginBottom: 16,
    }}>
      <div style={{ fontWeight: 600 }}>{hinweis}</div>
      {liste.length > 0 && (
        <button
          type="button"
          onClick={() => setOffen(o => !o)}
          style={{
            padding: 0, marginTop: 4, color: 'inherit', textDecoration: 'underline',
            background: 'none', border: 'none', cursor: 'pointer', font: 'inherit',
          }}
        >
          {offen ? 'Liste ausblenden' : 'Welche Dateien?'}
        </button>
      )}
      {offen && (
        <ul style={{ margin: '8px 0 0', paddingLeft: 18 }}>
          {liste.map((h, i) => (
            <li key={i}>{h.art} {h.bezeichnung} — {h.stand}{h.grund ? ` (${h.grund})` : ''}</li>
          ))}
          {mehr > 0 && <li>… und {mehr} weitere (vollständige Liste im Manifest.csv)</li>}
        </ul>
      )}
    </div>
  )
}
