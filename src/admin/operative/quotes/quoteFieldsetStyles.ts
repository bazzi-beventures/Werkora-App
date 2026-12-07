// Gemeinsame Stile der Offerten-Fieldsets (QuoteFieldsets.tsx).

export const FIELDSET_STYLE: React.CSSProperties = {
  border: '1px solid var(--border)', borderRadius: 'var(--radius-sm)', padding: 16, marginBottom: 20,
}

export const LEGEND_STYLE: React.CSSProperties = { fontWeight: 600, padding: '0 8px' }

export const CHECKBOX_LABEL_STYLE: React.CSSProperties = {
  display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 13, whiteSpace: 'nowrap',
}

export const BUTTON_ROW_STYLE: React.CSSProperties = { display: 'flex', gap: 8, flexWrap: 'wrap' }
