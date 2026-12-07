import type { ProjectTask } from '../../api/projectTasks'
import { formatDateTime } from '../../shared/datetime'

// Aufgaben — Checkliste vom Büro, vom Monteur abhakbar. Aus ProjekteScreen.tsx
// gezogen (tech-schulden-2026-12.md §6 Charge U Punkt 3).

interface Props {
  tasks: ProjectTask[]
  onToggle: (t: ProjectTask) => Promise<void>
}

export function AufgabenKarte({ tasks, onToggle }: Props) {
  return (
    <div className="projekte-detail-card">
      <div className="projekte-detail-title">Aufgaben</div>
      {tasks.map(t => (
        <label
          key={t.id}
          style={{ display: 'flex', alignItems: 'flex-start', gap: 10, padding: '8px 0', cursor: 'pointer' }}
        >
          <input
            type="checkbox"
            checked={t.is_done}
            onChange={() => void onToggle(t)}
            style={{ width: 20, height: 20, marginTop: 1, flexShrink: 0, accentColor: 'var(--accent)' }}
          />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{
              fontSize: 14,
              whiteSpace: 'pre-wrap',
              textDecoration: t.is_done ? 'line-through' : 'none',
              color: t.is_done ? 'var(--text-muted, #888)' : 'var(--text)',
            }}>
              {t.text}
            </div>
            {t.is_done && (t.done_by_name || t.done_at) && (
              <div style={{ fontSize: 11, color: 'var(--text-muted, #888)', marginTop: 2 }}>
                {t.done_by_name ? `erledigt von ${t.done_by_name}` : 'erledigt'}
                {t.done_at ? ` · ${formatDateTime(t.done_at)}` : ''}
              </div>
            )}
          </div>
        </label>
      ))}
    </div>
  )
}
