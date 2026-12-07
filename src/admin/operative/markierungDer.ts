import type { TerminFarbe } from '../../api/admin/tenant'

// Die Markierung unter den Terminfarben (MarkierungWahl.tsx).

/** Der Eintrag, der an jedem Termin-Typ wählbar ist — höchstens einer. */
export function markierungDer(kategorien: TerminFarbe[]): TerminFarbe | undefined {
  return kategorien.find(k => k.markierung)
}
