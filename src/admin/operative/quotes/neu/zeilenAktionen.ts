// Menü-Aktionen einer Waren-Zeile (Maske «Offerte neu»). Eigene Datei, damit die
// Komponenten-Dateien nur Komponenten exportieren (Fast Refresh).

import type { Reorder } from '../../QuoteRowControls'
import type { MenuAktion } from './Bausteine'

/** Verschieben + Option (im «⋯») und Entfernen (als ✕ daneben) einer Zeile. */
export function zeilenAktionen(i: number, anzahl: number, reorder: Reorder, opts: {
  optionalEnabled: boolean; optional: boolean; onOptional: (v: boolean) => void; onRemove: () => void
}): MenuAktion[] {
  return [
    { label: 'Nach oben', disabled: i === 0, onClick: () => reorder.moveRow(i, i - 1) },
    { label: 'Nach unten', disabled: i === anzahl - 1, onClick: () => reorder.moveRow(i, i + 1) },
    ...(opts.optionalEnabled ? [{
      label: 'Option (nicht im Total)', an: opts.optional, onClick: () => opts.onOptional(!opts.optional),
    }] : []),
    { label: 'Entfernen', gefahr: true, onClick: opts.onRemove },
  ]
}
