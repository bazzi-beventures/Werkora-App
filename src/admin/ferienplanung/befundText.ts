import type { Befund } from '../../api/admin/ferienplanung'

// Text der Befunde in der Ferienplanung (BefundListe.tsx) — rein.

function datum(iso: string): string {
  const [j, m, t] = iso.split('-')
  return `${t}.${m}.${j}`
}

/** Kurzer Text: Titel, Tage, wer im Weg steht. */
export function befundText(b: Befund): string {
  const tage = b.tage.length === 0 ? '' : b.tage.length === 1 ? ` am ${datum(b.tage[0])}`
    : ` an ${b.tage.length} Tagen (${datum(b.tage[0])}–${datum(b.tage[b.tage.length - 1])})`
  const wer = b.konkurrenz.length
    ? ` — ${b.konkurrenz.map(k => `${k.name}${k.status === 'requested' ? ' (beantragt)' : ''}`).join(', ')}` : ''
  const gesetz = b.gesetz ? ` [${b.gesetz}]` : ''
  return `${b.titel}${tage}${wer}${gesetz}`
}

export function hatHartenBefund(befunde: Befund[] | undefined): boolean {
  return (befunde ?? []).some(b => b.haerte === 'hart')
}
