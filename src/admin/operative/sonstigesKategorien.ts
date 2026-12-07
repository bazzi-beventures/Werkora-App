import type { AppointmentKind } from '../../api/admin'
import type { TerminFarbe } from '../../api/admin/tenant'
import { markierungDer } from './markierungDer'

// Kategorien und Typwechsel für «Sonstiges» (SonstigesWahl.tsx) — rein.

/** Die Kategorien, die «Sonstiges» sein kann — ohne den Standard-Eintrag, der
 *  ist kein Sonstiges, sondern der geplante Einsatz selbst. */
export function sonstigesKategorien(kategorien: TerminFarbe[]): TerminFarbe[] {
  return kategorien.filter(k => !k.standard)
}

/** Termin-Typ wechseln: wer «Sonstiges» verlässt, plant einen Einsatz — die
 *  Farbe fällt weg ('' = entfernen), der Plan nimmt die Standardfarbe. Nur die
 *  Markierung (§9, etwa «Reservation») gilt an jedem Typ und bleibt. */
export function typWechsel(
  kind: AppointmentKind, colorCategory: string | undefined, kategorien: TerminFarbe[] = [],
): string | undefined {
  if (kind === 'sonstiges' || !colorCategory) return colorCategory
  return colorCategory === markierungDer(kategorien)?.key ? colorCategory : ''
}
