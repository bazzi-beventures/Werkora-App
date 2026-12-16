// Unter der Statuskarte der Datensicherung: das letzte heruntergeladene Vollbackup,
// die Erinnerung «Datensicherung fällig» (docs/specs/datensicherung-v3.md §5.8) und die
// letzten 10 Läufe (§5.6, B7). Ohne Dateinamen und Links.

import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { getDocumentBackupHistory, setDocumentBackupErinnerung } from '../../api/admin'
import { queryClient } from '../../shared/queryClient'
import { ERINNERUNG_RHYTHMEN, historieZeile, letztesVollbackupText } from './backupBericht'

export function BackupHistorie({ stand }: { stand: string }) {
  // `stand` (id + Status des aktuellen Laufs) im Schlüssel: wechselt der Lauf, lädt
  // die Liste neu.
  const { data } = useQuery({
    queryKey: ['datensicherung', 'historie', stand],
    queryFn: getDocumentBackupHistory,
  }, queryClient)
  const [fehler, setFehler] = useState(false)
  if (!data) return null
  const erinnerung = data.erinnerung

  const waehle = async (monate: number) => {
    setFehler(false)
    try {
      await setDocumentBackupErinnerung(monate)
      await queryClient.invalidateQueries({ queryKey: ['datensicherung', 'historie'] })
    } catch {
      setFehler(true)
    }
  }

  return (
    <div style={{
      maxWidth: 560, marginTop: 16, border: '1px solid var(--border)',
      borderRadius: 'var(--radius-md)', padding: 20, background: 'var(--surface)',
    }}>
      <div data-testid="letztes-vollbackup" style={{ fontWeight: 600, color: 'var(--text-strong)' }}>
        {letztesVollbackupText(erinnerung.letztes_vollbackup)}
      </div>
      <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 13, marginTop: 8 }}>
        Erinnern im Dashboard
        <select
          value={erinnerung.erinnerung_monate}
          onChange={e => { void waehle(Number(e.target.value)) }}
          aria-label="Erinnerung Datensicherung"
        >
          {ERINNERUNG_RHYTHMEN.map(r => <option key={r.monate} value={r.monate}>{r.text}</option>)}
        </select>
      </label>
      {erinnerung.faellig && (
        <div style={{ fontSize: 13, color: 'var(--warning-ink)', marginTop: 6 }}>
          Ein neues Vollbackup ist fällig.
        </div>
      )}
      {fehler && (
        <div style={{ fontSize: 13, color: 'var(--danger-ink)', marginTop: 6 }}>
          Die Erinnerung konnte nicht gespeichert werden.
        </div>
      )}
      {data.laeufe.length > 0 && (<>
        <div style={{ fontWeight: 600, color: 'var(--text-strong)', margin: '16px 0 8px' }}>
          Letzte Sicherungen
        </div>
        <table style={{ width: '100%', fontSize: 13, borderCollapse: 'collapse' }}>
          <tbody>
            {data.laeufe.map(lauf => {
              const z = historieZeile(lauf)
              return (
                <tr key={lauf.id} style={{ borderTop: '1px solid var(--border)' }}>
                  <td style={{ padding: '6px 8px 6px 0', whiteSpace: 'nowrap' }}>{z.datum}</td>
                  <td style={{ padding: '6px 8px' }}>{z.typ}</td>
                  <td style={{ padding: '6px 8px', color: 'var(--text-muted)' }}>{z.groesse}</td>
                  <td style={{ padding: '6px 0 6px 8px', color: 'var(--text-muted)' }}>{z.stand}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </>)}
    </div>
  )
}
