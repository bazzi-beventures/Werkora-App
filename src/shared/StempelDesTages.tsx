import type { ZeitTag } from '../api/chat'

const ART: Record<string, string> = { ein: 'Ein', pause: 'Pause', weiter: 'Weiter', aus: 'Aus' }

/**
 * «Bereits erfasst: 07:02 Ein · 12:01 Pause · 12:45 Weiter · 17:10 Aus» über dem
 * Korrekturformular (WW-122). `className` aus der jeweiligen App (corr-hint in
 * der Mitarbeiter-App, admin-form-hint im Admin).
 */
export function StempelDesTages({ tag, className }: { tag: ZeitTag | undefined; className: string }) {
  if (!tag) return null
  if (tag.stempel.length === 0) {
    return <div className={className}>An diesem Tag ist noch nichts gestempelt.</div>
  }
  const zeile = tag.stempel.map(s => `${s.zeit} ${ART[s.art] ?? s.art}`).join(' · ')
  return (
    <div className={className}>
      <div>Bereits erfasst: {zeile}</div>
      {tag.sitzungen > 1 && tag.vorschlag && (
        <div>
          Mehrere Einstempelungen an diesem Tag — der Antrag ersetzt die letzte
          (ab {tag.vorschlag.clock_in}). Die Felder sind mit ihr vorbefüllt.
        </div>
      )}
    </div>
  )
}
