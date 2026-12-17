// Eine Reihenfolge für Katalog-Material und freie Positionen (docs/specs/offerte-neu.md §9).
//
// Gespeichert bleiben die beiden Listen getrennt (material_items / extra_product_items —
// Nachkalkulation, Lieferanten-Marge und Bonus hängen daran). Die Maske «Offerte neu»
// zeigt sie als einen Block «Waren»; welche Zeile wo steht, trägt jede Zeile als `pos`
// (über beide Listen gezählt). Vorher kam ein Katalog-Artikel immer vor alle freien
// Positionen — nach einer Lieferanten-PDF also «oben» statt unten (Gehlhaar, 2026-12).
//
// Dieselbe Regel wie services/waren_reihenfolge.py (Offerte, AB, Rechnung):
//   * Zeilen mit `pos` nach `pos`;
//   * Zeilen ohne `pos` danach, wie bisher erst Material, dann freie Positionen.
// Ohne `pos` (Bestand, frisch eingelesene PDF-Zeilen) ändert sich also nichts.
//
// Katalog-Material steht nie innerhalb einer Zeilengruppe (Titel aus der Lieferanten-
// PDF, z.B. «Griesser Metallic»): sonst wäre unklar, zu welchem Lieferanten der Titel
// gehört. Wer es hineinschiebt, landet am Rand der Gruppe (`verschiebe`).

export type WarenArt = 'katalog' | 'frei'

/** Eine Zeile des Waren-Blocks: welche Liste und welcher Index darin. */
export interface WarenEintrag { art: WarenArt; i: number }

interface MitPos { pos?: number }
interface MitGruppe { gruppe?: string }

function gueltigePos(pos: unknown): number | null {
  return typeof pos === 'number' && Number.isInteger(pos) && pos >= 0 ? pos : null
}

/** Beide Listen in Anzeige- und Druck-Reihenfolge (stabil). */
export function warenReihenfolge(material: MitPos[], frei: MitPos[]): WarenEintrag[] {
  const alle = [
    ...material.map((r, i) => ({ art: 'katalog' as const, i, pos: gueltigePos(r.pos) })),
    ...frei.map((r, i) => ({ art: 'frei' as const, i, pos: gueltigePos(r.pos) })),
  ]
  // Array.prototype.sort ist stabil: gleicher Schlüssel → bisherige Reihenfolge.
  return alle
    .map((e, index) => ({ e, index }))
    .sort((a, b) => {
      const pa = a.e.pos, pb = b.e.pos
      if (pa === null && pb === null) return a.index - b.index
      if (pa === null) return 1
      if (pb === null) return -1
      return pa - pb || a.index - b.index
    })
    .map(({ e }) => ({ art: e.art, i: e.i }))
}

/** Gruppe eines Eintrags — nur freie Positionen haben eine. */
function gruppeVon(e: WarenEintrag | undefined, frei: MitGruppe[]): string {
  return e?.art === 'frei' ? (frei[e.i]?.gruppe ?? '') : ''
}

/**
 * Zeile `from` an die Stelle `to` schieben (Indizes der gemeinsamen Liste).
 *
 * Ein Katalog-Artikel, der danach mitten in einer Gruppe stünde, rutscht an deren Rand:
 * beim Schieben nach unten hinter die Gruppe, nach oben davor. «Nach unten» über eine
 * Gruppe hinweg ist damit ein Schritt, nicht einer je Zeile der Gruppe.
 */
export function verschiebe(order: WarenEintrag[], from: number, to: number, frei: MitGruppe[]): WarenEintrag[] {
  if (from === to || from < 0 || to < 0 || from >= order.length || to >= order.length) return order
  const next = order.slice()
  const [item] = next.splice(from, 1)
  next.splice(to, 0, item)
  if (item.art !== 'katalog') return next

  let k = to
  const g = gruppeVon(next[k - 1], frei)
  if (!g || gruppeVon(next[k + 1], frei) !== g) return next
  next.splice(k, 1)
  if (to > from) {
    // hinter das Ende der Gruppe
    while (k < next.length && gruppeVon(next[k], frei) === g) k++
  } else {
    // vor den Anfang der Gruppe
    while (k > 0 && gruppeVon(next[k - 1], frei) === g) k--
  }
  next.splice(k, 0, item)
  return next
}

/** `pos` je Zeile einer Liste aus der gemeinsamen Reihenfolge (0, 1, 2 … ohne Lücken). */
export function posFuer<T extends MitPos>(rows: T[], art: WarenArt, order: WarenEintrag[]): T[] {
  const platz = new Map<number, number>()
  order.forEach((e, k) => { if (e.art === art) platz.set(e.i, k) })
  return rows.map((r, i) => {
    const pos = platz.get(i)
    return pos === undefined || r.pos === pos ? r : { ...r, pos }
  })
}

/** Beide Listen mit lückenlosem `pos` in der aktuellen Reihenfolge — fürs Speichern
 *  aus der Maske «Offerte neu». */
export function mitPlatz<M extends MitPos, F extends MitPos>(material: M[], frei: F[]): [M[], F[]] {
  const order = warenReihenfolge(material, frei)
  return [posFuer(material, 'katalog', order), posFuer(frei, 'frei', order)]
}

/** Reihenfolge nach «Kopieren» (WW-144): die Kopie von `order[k]` steht direkt darunter.
 *  `neuerIndex` ist ihr Index in ihrer Liste — sie wird dort hinten angehängt. Eine Kopie
 *  aus einer Zeilengruppe bleibt so in derselben Gruppe. */
export function mitKopie(order: WarenEintrag[], k: number, neuerIndex: number): WarenEintrag[] {
  const e = order[k]
  if (!e) return order
  return [...order.slice(0, k + 1), { art: e.art, i: neuerIndex }, ...order.slice(k + 1)]
}
