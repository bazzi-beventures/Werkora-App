import { EmailRow } from './EmailRow'

// CC-Zeilen unter dem Empfängerfeld: leer, bis jemand auf «+ CC» klickt. Geteilt
// von der Auftragsbestätigung (SendQuoteMailDialog) und dem Rechnungsversand
// (WW-78) — beide schicken ein echtes CC in derselben Mail.
export function CcEmailRows({ value, onChange, disabled }: {
  value: string[]
  onChange: (next: string[]) => void
  disabled: boolean
}) {
  return (
    <>
      {value.map((v, i) => (
        <EmailRow
          key={`cc-${i}`}
          value={v}
          label={`CC ${i + 1}`}
          prefix="CC"
          disabled={disabled}
          onChange={next => onChange(value.map((x, j) => (j === i ? next : x)))}
          onRemove={() => onChange(value.filter((_, j) => j !== i))}
        />
      ))}
      <div style={{ marginTop: 8 }}>
        <button
          type="button"
          className="admin-btn admin-btn-secondary admin-btn-sm"
          disabled={disabled}
          onClick={() => onChange([...value, ''])}
        >
          + CC
        </button>
      </div>
    </>
  )
}
