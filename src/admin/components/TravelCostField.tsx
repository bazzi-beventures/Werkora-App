// Fahrzeitkosten und Material aus den Rapporten im Erstellen-Dialog an- oder
// abwählen. Fahrzeitkosten: Spec docs/specs/anzahlung-und-rapportauswahl.md §4 —
// jede Rechnung trägt sie sonst einmal, auch die zweite und dritte Teilrechnung.
// Rapport-Material (WW-145): z. B. die Klein-/Schmiermaterial-Pauschale des
// Monteurs, die bei einer Abrechnung nach Offerte schon im Preis steckt.
import type { RechnungsWahl } from '../utils/invoiceMode'

interface FieldProps {
  checked: boolean
  onChange: (next: boolean) => void
  disabled?: boolean
  label: string
  hint: string
}

function WahlField({ checked, onChange, disabled, label, hint }: FieldProps) {
  return (
    <div style={{ marginBottom: 12 }}>
      <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, cursor: disabled ? 'default' : 'pointer' }}>
        <input
          type="checkbox"
          checked={checked}
          disabled={disabled}
          onChange={e => onChange(e.target.checked)}
        />
        <span style={{ fontWeight: 600 }}>{label}</span>
      </label>
      <div style={{ fontSize: 11, color: 'var(--muted)', margin: '4px 0 0 24px' }}>{hint}</div>
    </div>
  )
}

interface Props {
  value: RechnungsWahl
  onChange: (next: RechnungsWahl) => void
  disabled?: boolean
}

export function TravelCostField({ value, onChange, disabled }: Props) {
  return (
    <>
      <WahlField
        checked={value.travel}
        onChange={travel => onChange({ ...value, travel })}
        disabled={disabled}
        label="Fahrzeitkosten verrechnen"
        hint={value.travel
          ? 'Die Fahrzeitkosten des Projekts bzw. der Offerte kommen auf die Rechnung.'
          : 'Die Rechnung erscheint ohne Fahrzeitkosten — z. B. weil sie schon auf einer anderen Rechnung stehen.'}
      />
      <WahlField
        checked={value.reportMaterial}
        onChange={reportMaterial => onChange({ ...value, reportMaterial })}
        disabled={disabled}
        label="Material aus Rapporten verrechnen"
        hint={value.reportMaterial
          ? 'Das in den Rapporten erfasste Material (z. B. Klein-/Schmiermaterial) kommt auf die Rechnung.'
          : 'Ohne Material aus den Rapporten — bei Abrechnung nach Offerte gilt das Material der Offerte. Die Rapporte gelten trotzdem als verrechnet.'}
      />
    </>
  )
}
