// Die Projektleiter-Auswahl im Kopf eines Dashboard-Panels — nichts, wenn die Rolle
// sie nicht hat (projektleiterAuswahl.ts).
import { ProjektleiterFilter } from '../components/ProjektleiterFilter'
import type { ProjektleiterAuswahl } from './projektleiterAuswahl'

interface Props {
  auswahl?: ProjektleiterAuswahl
  /** Zusätzlich zum Setzen der Auswahl, z.B. zurück auf Seite 1. */
  onChange?: () => void
}

export function PanelProjektleiterFilter({ auswahl, onChange }: Props) {
  if (!auswahl) return null
  return (
    <ProjektleiterFilter
      options={auswahl.options}
      value={auswahl.value}
      onChange={v => { auswahl.onChange(v); onChange?.() }}
    />
  )
}
