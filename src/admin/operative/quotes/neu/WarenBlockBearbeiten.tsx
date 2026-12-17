// Block «Waren» der Maske «Offerte neu» beim Bearbeiten (docs/specs/offerte-neu.md §7).
//
// Anders als beim Erstellen kennt die gespeicherte Offerte keine Artikelnummern: das
// PATCH erwartet aufgelöste Zeilen. Material steht darum als Karte mit eigenem Preis
// da (wie eine freie Position, ohne EK), und ein Katalog-Artikel wird beim Hinzufügen
// mit Name und Verkaufspreis aufgelöst — wie in der alten Bearbeiten-Maske.
//
// «+ Materialposition» öffnet die Katalogsuche gleich als neue Karte (WW-128) — wie
// «+ Katalog-Artikel» beim Erstellen. Vorher hängte der Knopf eine leere Karte an, und
// der Katalog stand als eigenes Suchfeld darüber, das man übersah. Wer ein Material
// ohne Katalog braucht, nimmt in der Karte «Ohne Katalog erfassen».
//
// Material und freie Positionen stehen als eine Liste nach `pos` da (§9,
// useWarenReihenfolge); eine neue Position kommt unten an, egal welcher Art.

import { Fragment, useState } from 'react'
import { ZeilenGruppenTitel } from '../ZeilenGruppenTitel'
import { MaterialCombobox } from '../../MaterialCombobox'
import type { QuoteMasterData } from '../useQuoteMasterData'
import type { RowList } from '../useRowList'
import type { EditExtraRow, EditFreeRow } from '../quoteTypes'
import { BlockKopf, Marke } from './Bausteine'
import { FreiePositionKarte, KatalogFilter, WarenKnoepfe } from './WarenTeile'
import type { PdfEinlesen } from './WarenTeile'
import { useWarenReihenfolge } from './useWarenReihenfolge'

const LEERE_MATERIALZEILE: EditFreeRow = { description: '', quantity: '', unit: 'Stk', unit_price: '' }
const LEERE_FREIE_ZEILE: EditExtraRow = { description: '', quantity: '1', unit: 'Stk', unit_price: '' }

export function WarenBlockBearbeiten({
  material, extraProducts, master, summe, rabattHinweis, pdf, pdfFileRef,
}: {
  material: RowList<EditFreeRow>
  extraProducts: RowList<EditExtraRow>
  master: QuoteMasterData
  summe: number | null
  rabattHinweis?: string
  pdf: PdfEinlesen
  pdfFileRef: React.RefObject<HTMLInputElement | null>
}) {
  const [filterOffen, setFilterOffen] = useState(false)
  const [lieferant, setLieferant] = useState('')
  const [gruppe, setGruppe] = useState('')
  const [katalogWahl, setKatalogWahl] = useState(false)
  const waren = useWarenReihenfolge(material, extraProducts)

  // Katalog-Artikel als aufgelöste Zeile anhängen: VK (calc_vk, sonst unit_price) und
  // Name client-seitig, weil das PATCH keine art_nr kennt.
  function katalogArtikel(artNr: string) {
    const m = master.materials.find(x => String(x.art_nr) === String(artNr))
    if (!m) return
    waren.anhaengenKatalog({ description: m.name, quantity: '1', unit: m.unit || 'Stk', unit_price: String(m.calc_vk ?? m.unit_price ?? 0) })
  }

  return (
    <section className="on-block" aria-label="Waren">
      <BlockKopf titel="Waren" summe={summe} hinweis={rabattHinweis} />

      {waren.order.map((e, k) => e.art === 'katalog' ? (
        <FreiePositionKarte key={`m${e.i}`} row={material.rows[e.i]} i={k} anzahl={waren.order.length}
          reorder={waren.reorder} optionalEnabled={master.optionalEnabled} mitEk={false} marke="Material"
          onUpdate={p => material.update(e.i, p)} onRemove={() => material.remove(e.i)}
          onKopieren={() => waren.kopieren(k)} />
      ) : (
        <Fragment key={`f${e.i}`}>
          <ZeilenGruppenTitel rows={waren.gruppen} i={k} />
          <FreiePositionKarte row={extraProducts.rows[e.i]} i={k} anzahl={waren.order.length}
            reorder={waren.reorder} optionalEnabled={master.optionalEnabled}
            onUpdate={p => extraProducts.update(e.i, p)} onRemove={() => extraProducts.remove(e.i)}
            onKopieren={() => waren.kopieren(k)} />
        </Fragment>
      ))}

      {katalogWahl && (
        <div className="on-karte" role="group" aria-label="Neue Materialposition">
          <div className="on-karte-kopf">
            <MaterialCombobox
              materials={master.materials}
              supplierMap={master.supplierMap}
              supplierFilter={lieferant}
              categoryFilter={gruppe}
              value=""
              autoFocus
              onChange={artNr => { if (artNr) { katalogArtikel(artNr); setKatalogWahl(false) } }}
              className="on-karte-haupt"
            />
            <Marke>Katalog</Marke>
          </div>
          <div className="on-knoepfe">
            <button type="button" className="admin-btn admin-btn-secondary admin-btn-sm on-knopf-leise"
              onClick={() => { waren.anhaengenKatalog({ ...LEERE_MATERIALZEILE }); setKatalogWahl(false) }}>
              Ohne Katalog erfassen
            </button>
            <button type="button" className="admin-btn admin-btn-secondary admin-btn-sm on-knopf-leise"
              onClick={() => setKatalogWahl(false)}>Abbrechen</button>
          </div>
        </div>
      )}
      <WarenKnoepfe pdf={pdf} pdfFileRef={pdfFileRef} filterOffen={filterOffen}
        filterAktiv={!!(lieferant || gruppe)} onFilter={() => setFilterOffen(o => !o)}
        vorne={<>
          <button type="button" className="admin-btn admin-btn-secondary admin-btn-sm"
            onClick={() => setKatalogWahl(true)}>+ Materialposition</button>
          <button type="button" className="admin-btn admin-btn-secondary admin-btn-sm"
            onClick={() => waren.anhaengenFrei({ ...LEERE_FREIE_ZEILE })}>+ Freie Position</button>
        </>} />
      {filterOffen && <KatalogFilter master={master} lieferant={lieferant} gruppe={gruppe}
        setLieferant={setLieferant} setGruppe={setGruppe} />}
      {pdf.pdfError && <div className="admin-alert admin-alert-error" role="alert">{pdf.pdfError}</div>}
    </section>
  )
}
