import { RichTextField } from './RichTextField'
import type { UseTenantTextResult } from './useTenantText'

interface TenantTextSettingProps {
  title: string
  // Beschreibung; die Zustands-Hinweise (Default / bewusst leer) hängt die
  // Komponente selbst an.
  subtitle: React.ReactNode
  state: UseTenantTextResult
  editor: 'rich' | 'textarea'
  rows: number
  placeholder: string
  saveLabel: string
  // Grauer Hinweistext rechts neben den Knöpfen.
  hint: React.ReactNode
  // 3-Zustand: Text, der erscheint, wenn bewusst leer gespeichert wurde.
  emptyStateHint?: string
  // Erste Sektion eines Panels rückt weniger weit vom Kopf ab.
  first?: boolean
}

export function TenantTextSetting({
  title, subtitle, state, editor, rows, placeholder, saveLabel, hint, emptyStateHint, first = false,
}: TenantTextSettingProps) {
  return (
    <>
      <div className="admin-page-header" style={{ marginTop: first ? 8 : 24 }}>
        <div>
          <div className="admin-page-title" style={{ fontSize: 18 }}>{title}</div>
          <div className="admin-page-subtitle">
            {subtitle}
            {state.isDefault && ' Aktuell wird der System-Standardtext verwendet.'}
            {emptyStateHint && !state.isDefault && state.saved.trim() === '' && ` ${emptyStateHint}`}
          </div>
        </div>
      </div>
      <div className="admin-table-wrap" style={{ padding: 16 }}>
        {state.error && <div className="admin-form-error" style={{ marginBottom: 8 }}>{state.error}</div>}
        {editor === 'rich' ? (
          <RichTextField
            rows={rows}
            value={state.value}
            onChange={state.setValue}
            placeholder={placeholder}
          />
        ) : (
          <textarea
            className="admin-form-input"
            rows={rows}
            value={state.value}
            onChange={e => state.setValue(e.target.value)}
            placeholder={placeholder}
            style={{ resize: 'vertical', lineHeight: 1.5 }}
          />
        )}
        <div style={{ display: 'flex', gap: 12, marginTop: 12, alignItems: 'center', flexWrap: 'wrap' }}>
          <button
            className="admin-btn admin-btn-primary"
            onClick={() => void state.save(false)}
            disabled={state.saving || state.value === state.saved}
          >
            {state.saving ? 'Speichern…' : saveLabel}
          </button>
          <button
            className="admin-btn admin-btn-secondary"
            onClick={() => void state.save(true)}
            disabled={state.saving || state.isDefault}
          >
            Auf Standardtext zurücksetzen
          </button>
          <span style={{ color: 'var(--muted)', fontSize: 13 }}>{hint}</span>
        </div>
      </div>
    </>
  )
}
