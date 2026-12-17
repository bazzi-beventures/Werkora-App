// Gemeinsame Reihenfolge im Block «Waren» (Erstellen und Bearbeiten), offerte-neu §9:
// Katalog-Material und freie Positionen stehen als eine Liste da, Verschieben und
// Hinzufügen schreiben `pos` in beide Zeilenlisten. Regel und Gruppen-Rand stehen in
// ../warenReihenfolge.ts.

import { useVerschieben } from '../../useReorder'
import type { RowList } from '../useRowList'
import { mitKopie, posFuer, verschiebe, warenReihenfolge } from '../warenReihenfolge'
import type { WarenEintrag } from '../warenReihenfolge'

export function useWarenReihenfolge<M extends { pos?: number }, F extends { pos?: number; gruppe?: string }>(
  material: RowList<M>,
  frei: RowList<F>,
) {
  const order = warenReihenfolge(material.rows, frei.rows)

  function setze(neu: WarenEintrag[]) {
    material.set(rows => posFuer(rows, 'katalog', neu))
    frei.set(rows => posFuer(rows, 'frei', neu))
  }

  // Indizes sind die der gemeinsamen Liste (wie sie die Karten bekommen).
  const reorder = useVerschieben((from, to) => setze(verschiebe(order, from, to, frei.rows)))

  /** Neue Zeile ans Ende — erst alle bisherigen nummerieren, damit Zeilen ohne `pos`
   *  (frisch aus der Lieferanten-PDF) nicht hinter die neue rutschen. */
  function anhaengenKatalog(row: M) {
    setze(order)
    material.add({ ...row, pos: order.length })
  }
  function anhaengenFrei(row: F) {
    setze(order)
    frei.add({ ...row, pos: order.length })
  }

  /** «Kopieren» (WW-144): Kopie der Zeile `k` (gemeinsame Liste) direkt darunter, mit
   *  allen Feldern — auch Gruppe, EK/Aufschlag und Unter-Positionen. Gespeichert wird
   *  wie jede Änderung erst mit «Speichern». */
  function kopieren(k: number) {
    const e = order[k]
    if (!e) return
    const liste: RowList<M> | RowList<F> = e.art === 'katalog' ? material : frei
    const neu = mitKopie(order, k, liste.rows.length)
    if (e.art === 'katalog') {
      material.set(rows => posFuer([...rows, { ...rows[e.i] }], 'katalog', neu))
      frei.set(rows => posFuer(rows, 'frei', neu))
    } else {
      material.set(rows => posFuer(rows, 'katalog', neu))
      frei.set(rows => posFuer([...rows, { ...rows[e.i] }], 'frei', neu))
    }
  }

  /** Für ZeilenGruppenTitel: die Gruppe je Zeile der gemeinsamen Liste (Katalog: keine). */
  const gruppen = order.map(e => (e.art === 'frei' ? { gruppe: frei.rows[e.i]?.gruppe } : {}))

  return { order, reorder, anhaengenKatalog, anhaengenFrei, kopieren, gruppen }
}
