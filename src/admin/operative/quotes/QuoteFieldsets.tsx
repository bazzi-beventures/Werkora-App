// Teile, die Erstellen und Bearbeiten teilen: Bonus-Hinweis und Katalog-Filter der
// Waren-Karten (neu/WarenTeile) und die Textblöcke am Fuss beider Formulare. Die
// Positions-Sektionen der alten Maske sind seit 2026-12-11 entfernt
// (docs/specs/offerte-neu.md §8).

import { fmtCHF } from '../../utils/format'
import { RichTextField } from '../../components/RichTextField'
import { SpellcheckTextarea } from '../SpellcheckTextarea'
import type { Supplier } from './quoteTypes'

const BONUS_BASE_TITLE =
  'In diesem Preis steckt die automatische Endziffern-Aufrundung. Der Wert daneben ist '
  + 'der kalkulierte Preis ohne sie. Wer den Preis von Hand überschreibt, setzt damit '
  + 'eine neue Basis — der Aufschlag wird beim Speichern frisch daraus gezogen.'

/** Zeigt bei aufgeschlagenen Waren-Zeilen den kalkulierten Preis ohne Aufschlag.
 *
 * Seit docs/specs/werkora-bonus-produktpositionen.md verschwindet der Werkora Bonus
 * in den Einzelpreisen statt in einer eigenen Zeile. Das Eingabefeld zeigt weiterhin
 * den GESPEICHERTEN Preis — was gedruckt wurde, muss in der Maske stehen. Ohne diesen
 * Hinweis wäre aber nicht mehr erkennbar, warum dort 769.50 statt der kalkulierten
 * 750.00 steht. Zeilen ohne Aufschlag zeigen nichts an. */
export function BonusBaseHint({ base }: { base?: number }) {
  if (base === undefined) return null
  return (
    <span
      style={{ fontSize: 11, color: 'var(--muted)', alignSelf: 'center', whiteSpace: 'nowrap' }}
      title={BONUS_BASE_TITLE}
    >
      Basis {fmtCHF(base)}
    </span>
  )
}

// ─── Material-Filter ────────────────────────────────────────

/** Lieferant + Artikelgruppe grenzen die Katalog-Auswahl ein (Materialstämme
 *  haben je nach Mandant mehrere tausend Artikel). Rein optional. */
export function MaterialFilters({
  supplierOptions, categories, supplierFilter, categoryFilter, onSupplierChange, onCategoryChange, labelled = false,
}: {
  supplierOptions: Supplier[]
  categories: string[]
  supplierFilter: string
  categoryFilter: string
  onSupplierChange: (v: string) => void
  onCategoryChange: (v: string) => void
  labelled?: boolean
}) {
  return (
    <>
      <select
        className="admin-form-select"
        style={{ flex: 1, minWidth: 160 }}
        aria-label={labelled ? 'Lieferant filtern' : undefined}
        value={supplierFilter}
        onChange={e => onSupplierChange(e.target.value)}
      >
        <option value="">Alle Lieferanten</option>
        {supplierOptions.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
      </select>
      <select
        className="admin-form-select"
        style={{ flex: 1, minWidth: 160 }}
        aria-label={labelled ? 'Artikelgruppe filtern' : undefined}
        value={categoryFilter}
        onChange={e => onCategoryChange(e.target.value)}
      >
        <option value="">Alle Artikelgruppen</option>
        {categories.map(c => <option key={c} value={c}>{c}</option>)}
      </select>
    </>
  )
}

// ─── Produktbeschreibung und Bemerkungen ────────────────────

/** Die beiden Textblöcke am Fuss beider Masken. Die Checkbox «Standard-Bemerkungen
 *  verwenden» gibt es nur beim Erstellen — beim Bearbeiten steht dort der Text,
 *  der auf der Offerte steht, und der Mandanten-Standard hat nichts mehr zu suchen. */
export function QuoteTextFields({
  productDescription, notes, onProductDescriptionChange, onNotesChange, notesPlaceholder, standardNotes,
  projectId,
}: {
  productDescription: string
  notes: string
  onProductDescriptionChange: (v: string) => void
  onNotesChange: (v: string) => void
  notesPlaceholder: string
  standardNotes?: { checked: boolean; onChange: (on: boolean) => void }
  /** Projekt der Offerte — «Beschreibung formulieren» liest daraus die Leistungsart. */
  projectId?: string | null
}) {
  return (
    <>
      <div style={{ marginBottom: 20 }}>
        <label className="admin-form-label">Produktbeschreibung</label>
        {/* `compose`: aus Stichworten («Hagelschaden Ersatz Lamellenstoren, neu
            Lamisol 90 konventionell, Farbe VSR 140») wird der fertige Offerttext.
            Genau hier und sonst nirgends — dieses Feld steht so im Kundendokument.
            `rich` (WS-37): fette Zwischentitel und Aufzählungen wie bei den
            Bemerkungen; das PDF druckt das Feld mit dem `richtext`-Filter. */}
        <SpellcheckTextarea
          value={productDescription}
          onChange={onProductDescriptionChange}
          placeholder="Beschreibung der angebotenen Produkte…"
          compose
          rich
          projectId={projectId}
        />
      </div>
      <div style={{ marginBottom: 20 }}>
        <label className="admin-form-label">Bemerkungen</label>
        {standardNotes && (
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8, fontWeight: 'normal', cursor: 'pointer' }}>
            <input type="checkbox" checked={standardNotes.checked} onChange={e => standardNotes.onChange(e.target.checked)} />
            <span>Standard-Bemerkungen verwenden</span>
          </label>
        )}
        <RichTextField value={notes} onChange={onNotesChange} placeholder={notesPlaceholder} />
      </div>
    </>
  )
}
