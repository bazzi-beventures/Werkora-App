import { ZeilenFeld } from './ZeilenFeld'
import { hasFixedPrice } from './quoteFormPruefung'

type DescPriceRow = { description: string; total_price: string }

interface DescPriceFieldsetProps<T extends DescPriceRow> {
  title: string
  rows: T[]
  onChange: (rows: T[]) => void
  addLabel: string
  defaultDescription?: string
}

export function DescPriceFieldset<T extends DescPriceRow>({
  title, rows, onChange, addLabel, defaultDescription = '',
}: DescPriceFieldsetProps<T>) {
  function update(i: number, patch: Partial<DescPriceRow>) {
    onChange(rows.map((r, j) => j === i ? { ...r, ...patch } : r))
  }
  function remove(i: number) {
    onChange(rows.filter((_, j) => j !== i))
  }
  function add() {
    onChange([...rows, { description: defaultDescription, total_price: '' } as T])
  }
  return (
    <fieldset style={{ border: '1px solid var(--border)', borderRadius: 'var(--radius-sm)', padding: 16, marginBottom: 20 }}>
      <legend style={{ fontWeight: 600, padding: '0 8px' }}>{title}</legend>
      {rows.map((row, i) => (
        <div key={i} style={{ display: 'flex', gap: 8, marginBottom: 8, alignItems: 'center' }}>
          <ZeilenFeld titel="Beschreibung" kopf={i === 0} style={{ flex: 3 }}>
            <input className="admin-form-input" placeholder="Beschreibung" aria-label="Beschreibung" value={row.description}
              onChange={e => update(i, { description: e.target.value })} />
          </ZeilenFeld>
          <ZeilenFeld titel="Betrag CHF" kopf={i === 0} style={{ flex: 1 }}>
            <input className="admin-form-input" placeholder="Betrag CHF" aria-label="Betrag CHF" value={row.total_price}
              onChange={e => update(i, { total_price: e.target.value })} />
          </ZeilenFeld>
          <button className="admin-btn admin-btn-danger admin-btn-sm" onClick={() => remove(i)} title="Entfernen">✕</button>
        </div>
      ))}
      <button className="admin-btn admin-btn-secondary admin-btn-sm" onClick={add}>{addLabel}</button>
    </fieldset>
  )
}

interface DiscountsFieldsetProps {
  laborDiscount: string
  materialDiscount: string
  fixedPrice: string
  onLaborChange: (v: string) => void
  onMaterialChange: (v: string) => void
  onFixedPriceChange: (v: string) => void
}

export function DiscountsFieldset({
  laborDiscount, materialDiscount, fixedPrice,
  onLaborChange, onMaterialChange, onFixedPriceChange,
}: DiscountsFieldsetProps) {
  // Fixpreis ersetzt den Material-Rabattsatz (das Backend ignoriert ihn dann) —
  // das Feld wird gesperrt statt still übergangen zu werden.
  const fixed = hasFixedPrice(fixedPrice)
  return (
    <fieldset style={{ border: '1px solid var(--border)', borderRadius: 'var(--radius-sm)', padding: 16, marginBottom: 20 }}>
      <legend style={{ fontWeight: 600, padding: '0 8px' }}>Rabatte</legend>
      <div style={{ display: 'flex', gap: 16 }}>
        <div style={{ flex: 1 }}>
          <label className="admin-form-label">Rabatt auf Lohn (%)</label>
          <input className="admin-form-input" placeholder="0" value={laborDiscount} onChange={e => onLaborChange(e.target.value)} />
        </div>
        <div style={{ flex: 1 }}>
          <label className="admin-form-label" title="Gilt auf Materialpositionen sowie auf Weitere Produkte / Freie Positionen (inkl. per PDF eingelesene Materialien)">Rabatt auf Material &amp; Produkte (%)</label>
          <input className="admin-form-input" placeholder="0" value={materialDiscount} disabled={fixed}
            title={fixed ? 'Deaktiviert, solange ein Fixpreis gesetzt ist' : undefined}
            onChange={e => onMaterialChange(e.target.value)} />
        </div>
        <div style={{ flex: 1 }}>
          <label className="admin-form-label" title="Endbetrag inkl. MwSt, den der Kunde zahlen soll. Die Differenz zur Kalkulation wird als Rabatt auf Material & Produkte abgezogen.">Fixpreis (CHF, inkl. MwSt)</label>
          <input className="admin-form-input" placeholder="z.B. 5500" value={fixedPrice} onChange={e => onFixedPriceChange(e.target.value)} />
        </div>
      </div>
      <p style={{ fontSize: '0.8rem', color: 'var(--text-muted, #888)', margin: '8px 8px 0' }}>
        {fixed
          ? 'Der Fixpreis ist das gedruckte Total. Die Differenz zur Kalkulation erscheint als Rabatt auf Material & Produkte; der Material-Rabatt in Prozent ist deshalb deaktiviert. Liegt der Fixpreis über der Kalkulation oder unter Lohn + Fahrt, wird er nicht erreicht — das Total auf der Offerte zeigt dann den tatsächlichen Betrag.'
          : 'Fixpreis leer lassen, um mit Rabatt-Prozenten zu rechnen.'}
      </p>
    </fieldset>
  )
}

interface SkontoFieldsetProps {
  skontoActive: boolean
  skontoPct: string
  skontoDays: string
  onActiveChange: (v: boolean) => void
  onPctChange: (v: string) => void
  onDaysChange: (v: string) => void
  error?: string
}

// Skonto = Abzug bei früher Zahlung. Reiner Hinweis auf der Offerte (ändert das Total
// NICHT). Der konkrete Satz wird aus dem Begleittext der Offert-Vorlagen
// ({prozent}/{tage}/{betrag}) gebildet.
//
// Das Häkchen ersetzt die frühere Regel "leeres Feld = kein Skonto": die schluckte eine
// vergessene Eingabe wortlos, und die Offerte ging ohne Hinweis zum Kunden. Jetzt ist
// die Absicht explizit und ein angehaktes, aber leeres Feld ein Fehler.
export function SkontoFieldset({
  skontoActive, skontoPct, skontoDays, onActiveChange, onPctChange, onDaysChange, error,
}: SkontoFieldsetProps) {
  return (
    <fieldset style={{ border: '1px solid var(--border)', borderRadius: 'var(--radius-sm)', padding: 16, marginBottom: 20 }}>
      <legend style={{ fontWeight: 600, padding: '0 8px' }}>Skonto</legend>
      <label style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12, cursor: 'pointer' }}>
        <input
          type="checkbox"
          checked={skontoActive}
          onChange={e => onActiveChange(e.target.checked)}
        />
        <span>Skonto auf dieser Offerte ausweisen</span>
      </label>
      <div style={{ display: 'flex', gap: 16, opacity: skontoActive ? 1 : 0.5 }}>
        <div style={{ flex: 1 }}>
          <label className="admin-form-label" title="Abzug bei Zahlung innerhalb der Frist. Nur ein Hinweis auf der Offerte — das Total bleibt unverändert.">Skonto (%)</label>
          <input
            className="admin-form-input" placeholder="0" value={skontoPct}
            disabled={!skontoActive}
            onChange={e => onPctChange(e.target.value)}
          />
        </div>
        <div style={{ flex: 1 }}>
          <label className="admin-form-label" title="Zahlungsfrist in Tagen, innerhalb der der Skonto gilt">Frist (Tage)</label>
          <input
            className="admin-form-input" placeholder="z.B. 10" value={skontoDays}
            disabled={!skontoActive}
            onChange={e => onDaysChange(e.target.value)}
          />
        </div>
      </div>
      {error && (
        <p role="alert" style={{ fontSize: '0.85rem', color: 'var(--danger, #c0392b)', margin: '8px 8px 0' }}>
          {error}
        </p>
      )}
      <p style={{ fontSize: '0.8rem', color: 'var(--text-muted, #888)', margin: '8px 8px 0' }}>
        Nur ein Hinweis auf der Offerte — das Total bleibt unverändert. Der Begleittext stammt aus den Offert-Vorlagen.
      </p>
    </fieldset>
  )
}
