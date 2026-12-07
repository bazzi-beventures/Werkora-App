// Werte und Abschnitte des Spaltenfilters (ColumnFilter.tsx) — rein, ohne React.

export interface FilterOption {
  value: string
  label: string
  /** Trefferzahl hinter dem Wert ("Winterthur (312)"). */
  badge?: number
}

export interface DateRange {
  from: string
  to: string
}

export type FilterSection =
  | { kind: 'multi'; key: string; title?: string; options: FilterOption[]; empty?: string }
  | { kind: 'text'; key: string; title: string; placeholder?: string }
  | { kind: 'daterange'; key: string; title?: string }

export type FilterValue = string[] | string | DateRange

export type FilterValues = Record<string, FilterValue>

const EMPTY_RANGE: DateRange = { from: '', to: '' }

export function multiValue(values: FilterValues, key: string): string[] {
  const v = values[key]
  return Array.isArray(v) ? v : []
}

export function textValue(values: FilterValues, key: string): string {
  const v = values[key]
  return typeof v === 'string' ? v : ''
}

export function rangeValue(values: FilterValues, key: string): DateRange {
  const v = values[key]
  return v && typeof v === 'object' && !Array.isArray(v) ? v : EMPTY_RANGE
}

/** Wie viele Abschnitte dieses Filters gesetzt sind — färbt den Trichter ein. */
export function activeSectionCount(sections: FilterSection[], values: FilterValues): number {
  return sections.filter(s => {
    if (s.kind === 'multi') return multiValue(values, s.key).length > 0
    if (s.kind === 'text') return textValue(values, s.key).trim() !== ''
    const r = rangeValue(values, s.key)
    return r.from !== '' || r.to !== ''
  }).length
}

/** Leere Werte für die gegebenen Abschnitte — der "Keine"/"Zurücksetzen"-Zustand. */
export function clearedValues(sections: FilterSection[]): FilterValues {
  const out: FilterValues = {}
  for (const s of sections) {
    if (s.kind === 'multi') out[s.key] = []
    else if (s.kind === 'text') out[s.key] = ''
    else out[s.key] = { from: '', to: '' }
  }
  return out
}
