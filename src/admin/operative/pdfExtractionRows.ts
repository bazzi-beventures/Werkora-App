import { parseNum, vkFromEk, pctToFactor } from '../utils/quotePricing'

// Metadaten der Positionsauswahl, die an der Produktzeile mitgespeichert werden.
export interface ConfirmedPosition {
  label: string
  ek_price: number
  selected: boolean
  separate: boolean
}

export interface ConfirmedExtraProduct {
  description: string
  quantity: string
  unit: string
  unit_price: string
  ek_price: number
  margin_factor: number
  supplier_id: string | null
  category: string | null
  positions?: ConfirmedPosition[]
}

export interface PositionState {
  label: string
  ek_price: string
  selected: boolean   // Häkchen: kommt überhaupt in die Offerte
  separate: boolean   // „separat ausweisen": wird eine eigene Offert-Zeile
}

export interface RowState {
  name: string
  description: string
  quantity: string
  unit: string
  ek_price: string  // nur relevant, wenn keine Positionen vorhanden (Griesser/manuell)
  color: string     // '' = keine Farbe; sonst an jede Offert-Zeile dieser Karte angehängt
  category: string  // '' = keine Kategorie gewählt
  margin_pct: string
  positions: PositionState[]
}

// EK der Produktzeile = Summe der angehakten, NICHT separat ausgewiesenen Positionen.
// Ohne Positionen (Griesser/manuell): das freie EK-Feld.
function productEk(row: RowState): number {
  if (row.positions.length === 0) return parseNum(row.ek_price)
  return row.positions
    .filter(p => p.selected && !p.separate)
    .reduce((sum, p) => sum + parseNum(p.ek_price), 0)
}

// Hängt die Farbe der Karte an einen Offert-Zeilentext — ausser sie steht schon drin
// (der Griesser-Artikeltext nennt sie meist selbst: «… Farbe VSR 140 Metallic.»).
// Exportiert für Unit-Tests.
export function withColor(text: string, color: string): string {
  const c = color.trim()
  if (!c || !text) return text
  const norm = (s: string) => s.toLowerCase().replace(/\s+/g, ' ')
  if (norm(text).includes(norm(c))) return text
  return `${text}, Farbe ${c}`
}

// Baut die finalen Offert-Zeilen aus EINER Produktkarte:
// 1 Produktzeile (EK = Summe nicht-separater Positionen) + N separate Zeilen.
// Exportiert für Unit-Tests — reine Funktion, keine React-Abhängigkeit.
export function buildConfirmedRow(row: RowState, supplierId: string | null): ConfirmedExtraProduct[] {
  const out: ConfirmedExtraProduct[] = []
  const pct = parseNum(row.margin_pct)
  const factor = pctToFactor(pct)
  const hasPositions = row.positions.length > 0
  const category = row.category || null

  // Produktzeile: immer ohne Positionen, sonst nur wenn ≥1 nicht-separate Position gewählt ist.
  // Ohne Bezeichnung entsteht keine Zeile — sonst zählt der „Übernehmen"-Button Zeilen mit,
  // die das Formular beim Speichern ohnehin wegfiltert.
  const includeProduct = !hasPositions || row.positions.some(p => p.selected && !p.separate)
  // Die Farbe hängt an JEDER erzeugten Zeile, nicht nur an der Produktzeile: bei
  // Griesser sind alle Positionen separat, die Produktzeile (und mit ihr der
  // Artikeltext) entfällt — ohne das kam die Farbe nie in der Offerte an (WW-23).
  const color = row.color ?? ''
  const fullDescription = withColor(
    [row.name.trim(), row.description.trim()].filter(Boolean).join(' — '), color)
  if (includeProduct && fullDescription) {
    const ek = productEk(row)
    const vk = vkFromEk(ek, pct)
    out.push({
      description: fullDescription,
      quantity: row.quantity || '1',
      unit: row.unit || 'Stk',
      unit_price: String(vk),
      ek_price: ek,
      margin_factor: factor,
      supplier_id: supplierId,
      category,
      positions: hasPositions
        ? row.positions.map(p => ({
            label: p.label,
            ek_price: parseNum(p.ek_price),
            selected: p.selected,
            separate: p.separate,
          }))
        : undefined,
    })
  }

  // Separate Zeilen: jede angehakte Position mit „separat ausweisen".
  // Produktname als Kontext voranstellen (z. B. „P206C.03, Lamisol III 70 Fix — Küche 1570×965").
  for (const p of row.positions) {
    if (p.selected && p.separate && p.label.trim()) {
      const ek = parseNum(p.ek_price)
      const vk = vkFromEk(ek, pct)
      out.push({
        description: withColor([row.name.trim(), p.label.trim()].filter(Boolean).join(' — '), color),
        quantity: '1',
        unit: row.unit || 'Stk',
        unit_price: String(vk),
        ek_price: ek,
        margin_factor: factor,
        supplier_id: supplierId,
        category,
      })
    }
  }
  return out
}

// Was die Karte tatsächlich in die Offerte einbringt: jede erzeugte Zeile mit IHRER Menge.
// Nötig, weil die Menge nur an der Produktzeile hängt — separate Positionen sind eigene
// Zeilen à 1 Stk. Ohne diese Sicht zeigt eine Karte mit Menge 3 + separater Position eine
// Summe an, die weder Stückpreis noch Offert-Betrag ist.
// Exportiert für Unit-Tests — reine Funktion, keine React-Abhängigkeit.
export function cardOfferTotal(
  row: RowState, supplierId: string | null,
): { ek: number; vk: number; lines: number } {
  const lines = buildConfirmedRow(row, supplierId)
  const ek = lines.reduce((s, l) => s + l.ek_price * parseNum(l.quantity), 0)
  const vk = lines.reduce((s, l) => s + parseNum(l.unit_price) * parseNum(l.quantity), 0)
  return { ek, vk, lines: lines.length }
}
