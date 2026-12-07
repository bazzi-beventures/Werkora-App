import { parseNum } from '../utils/quotePricing'
import { type MaterialOption } from './MaterialCombobox'

// Kanonische Leistungsarten. Werte = CHECK-Constraint von reports.art_der_arbeit
// (Migration 20260809) und Spiegel von db.projects.WORK_TYPES; Labels wie auf dem
// gedruckten Rapportblatt (services/paper_rapport.WORK_TYPES).
export const WORK_TYPES: { value: string; label: string }[] = [
  { value: 'Neumontage', label: 'Neumontage' },
  { value: 'Wiedermontage', label: 'Wiedermontage' },
  { value: 'Umbau', label: 'Umbau/Ersatz' },
  { value: 'Reparatur', label: 'Reparatur' },
  { value: 'Wartung', label: 'Service/Wartung' },
  { value: 'Demontage', label: 'Demontage' },
]

// ── Preisanzeige (reine Funktionen, unit-getestet) ──────────────────────────
// VK je Einheit wie in der Combobox-Beschriftung: der kalkulierte VK (Stammpreis +
// Aufschlag der Artikelgruppe), sonst der Stammpreis. Nur eine ANZEIGE — verrechnet
// wird beim Rechnungslauf mit dem dann gültigen Katalogpreis (material_usage_vk).
export function materialUnitPrice(m: MaterialOption): number {
  // Beides null = Artikel ohne Preis im Stamm; die Zeile zeigt dann 0 statt
  // "NaN CHF". Verrechnet wird ohnehin erst beim Rechnungslauf.
  return m.calc_vk ?? m.unit_price ?? 0
}

// Zeilensumme einer Katalog-Materialzeile. Null, solange kein Artikel gewählt ist
// oder die Menge nicht als Zahl > 0 lesbar ist (dann zeigt die Zeile nur den VK).
export function materialLineTotal(m: MaterialOption | null, amount: string): number | null {
  if (!m) return null
  const qty = parseNum(amount)
  if (!(qty > 0)) return null
  return qty * materialUnitPrice(m)
}

// Zwischensumme über alle vollständigen Zeilen (Artikel + Menge > 0).
export function materialRowsTotal(
  rows: { artNr: string; amount: string }[],
  byArtNr: Map<string, MaterialOption>,
): number {
  return rows.reduce((sum, r) => sum + (materialLineTotal(byArtNr.get(r.artNr) ?? null, r.amount) ?? 0), 0)
}

// Zwischensumme der Fixpreis-Positionen (Menge × Preis/Einheit).
export function fixedRowsTotal(rows: { amount: string; unitPrice: string }[]): number {
  return rows.reduce((sum, r) => {
    const qty = parseNum(r.amount)
    return qty > 0 ? sum + qty * parseNum(r.unitPrice) : sum
  }, 0)
}
