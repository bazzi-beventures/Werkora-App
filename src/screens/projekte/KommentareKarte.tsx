import { formatDateTime } from '../../shared/datetime'
import type { ProjectComment } from '../../shared/projectDetail/types'
import type { KommentarEntwurf } from './useKommentarEntwurf'

// Kommentare im Projekt-Detail der Monteur-App — aus ProjekteScreen.tsx gezogen
// (tech-schulden-2026-12.md §6 Charge U Punkt 3), Verhalten unverändert.

const OFFLINE_COMMENT_HINT = 'Kommentare schreiben braucht eine Internetverbindung.'

interface Props {
  comments: ProjectComment[]
  online: boolean
  entwurf: KommentarEntwurf
}

export function KommentareKarte({ comments, online, entwurf }: Props) {
  const { newComment, setNewComment, addingComment } = entwurf
  return (
    <div className="projekte-detail-card">
      <div className="projekte-detail-title">Kommentare</div>
      {comments.length === 0 && (
        <div className="projekte-detail-empty" style={{ marginBottom: 10 }}>Noch keine Kommentare.</div>
      )}
      {comments.map(c => (
        <div key={c.id} style={{ marginBottom: 10, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 2 }}>
            <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--text)' }}>{c.author_name || 'Unbekannt'}</span>
            <span style={{ fontSize: 11, color: 'var(--text-muted, #888)' }}>{formatDateTime(c.created_at)}</span>
          </div>
          <div style={{ fontSize: 13 }}>{c.text}</div>
        </div>
      ))}
      {/* Lesen ja, schreiben braucht Netz (Spec §4.3). Offline gesperrt
          statt nach dem Tippen abgelehnt — es gibt keine Kommentar-Queue. */}
      {!online && <div className="projekte-offline-hint">{OFFLINE_COMMENT_HINT}</div>}
      <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
        <input
          style={{ flex: 1, padding: '8px 10px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border)', fontSize: 13, background: 'var(--surface, #fff)', color: 'var(--text)' }}
          placeholder="Kommentar…"
          value={newComment}
          disabled={!online}
          onChange={e => setNewComment(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); void entwurf.add() } }}
        />
        <button
          type="button"
          disabled={addingComment || !newComment.trim() || !online}
          onClick={entwurf.add}
          style={{ padding: '8px 14px', borderRadius: 'var(--radius-sm)', background: 'var(--accent)', color: '#fff', border: 'none', fontSize: 13, fontWeight: 600, cursor: 'pointer', opacity: addingComment || !newComment.trim() || !online ? 0.5 : 1 }}
        >
          {addingComment ? '…' : 'Senden'}
        </button>
      </div>
    </div>
  )
}
