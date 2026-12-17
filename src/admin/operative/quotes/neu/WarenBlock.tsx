// Block «Waren» der Maske «Offerte neu»: Katalog-Artikel und freie Positionen (von
// Hand, «Manuell erfassen» oder Lieferanten-PDF) in einem Block — für Rabatt und
// Rohertrag sind sie dasselbe. Gespeichert wird weiter getrennt (material_items /
// extra_product_items); die Reihenfolge über beide Listen trägt `pos` (§9,
// useWarenReihenfolge): eine neue Zeile kommt unten an, egal welcher Art. Die Fassung
// fürs Bearbeiten steht in WarenBlockBearbeiten.tsx, Gemeinsames in WarenTeile.tsx.

import { Fragment, useState } from 'react'
import { ZeilenGruppenTitel } from '../ZeilenGruppenTitel'
import { MaterialCombobox } from '../../MaterialCombobox'
import { lineTotal, parseNum } from '../../../utils/quotePricing'
import type { QuoteMasterData } from '../useQuoteMasterData'
import type { RowList } from '../useRowList'
import type { ExtraProductRow, MaterialRow } from '../quoteTypes'
import { BlockKopf, Feld, Marke, Rechenwert, ZeilenMenu } from './Bausteine'
import { FreiePositionKarte, KatalogFilter, WarenKnoepfe } from './WarenTeile'
import { useWarenReihenfolge } from './useWarenReihenfolge'
import { zeilenAktionen } from './zeilenAktionen'
import type { PdfEinlesen } from './WarenTeile'

export type { PdfEinlesen } from './WarenTeile'

const LEERE_KATALOGZEILE: MaterialRow = { art_nr: '', quantity: '' }
const LEERE_FREIE_ZEILE: ExtraProductRow = { description: '', quantity: '1', unit: 'Stk', unit_price: '' }

export function WarenBlock({
  material, extraProducts, master, katalogPreise, summe, rabattHinweis, pdf, pdfFileRef,
}: {
  material: RowList<MaterialRow>
  extraProducts: RowList<ExtraProductRow>
  master: QuoteMasterData
  /** art_nr → Verkaufspreis laut Vorschau (massgeblich); sonst der VK des Katalogs. */
  katalogPreise: Map<string, number>
  summe: number | null
  rabattHinweis?: string
  pdf: PdfEinlesen
  pdfFileRef: React.RefObject<HTMLInputElement | null>
}) {
  const [filterOffen, setFilterOffen] = useState(false)
  const [lieferant, setLieferant] = useState('')
  const [gruppe, setGruppe] = useState('')
  const waren = useWarenReihenfolge(material, extraProducts)

  return (
    <section className="on-block" aria-label="Waren">
      <BlockKopf titel="Waren" summe={summe} hinweis={rabattHinweis} />

      {waren.order.map((e, k) => {
        if (e.art === 'frei') {
          const row = extraProducts.rows[e.i]
          return (
            <Fragment key={`f${e.i}`}>
              <ZeilenGruppenTitel rows={waren.gruppen} i={k} />
              <FreiePositionKarte row={row} i={k} anzahl={waren.order.length}
                reorder={waren.reorder} optionalEnabled={master.optionalEnabled}
                onUpdate={p => extraProducts.update(e.i, p)} onRemove={() => extraProducts.remove(e.i)}
                onKopieren={() => waren.kopieren(k)} />
            </Fragment>
          )
        }
        const i = e.i
        const row = material.rows[i]
        const mat = master.materials.find(m => m.art_nr === row.art_nr)
        const preis = row.art_nr ? (katalogPreise.get(row.art_nr) ?? mat?.calc_vk ?? mat?.unit_price ?? null) : null
        const total = preis == null ? null : lineTotal(parseNum(row.quantity), preis)
        return (
          <div key={`k${i}`} className="on-karte" {...waren.reorder.rowProps(k)}>
            <div className="on-karte-kopf">
              <MaterialCombobox
                materials={master.materials}
                supplierMap={master.supplierMap}
                supplierFilter={lieferant}
                categoryFilter={gruppe}
                value={row.art_nr}
                onChange={artNr => material.update(i, { art_nr: artNr })}
                className="on-karte-haupt"
              />
              <Marke>Katalog</Marke>
              <ZeilenMenu aktionen={zeilenAktionen(k, waren.order.length, waren.reorder, {
                optionalEnabled: master.optionalEnabled, optional: !!row.optional,
                onOptional: v => material.update(i, { optional: v }), onRemove: () => material.remove(i),
                onKopieren: () => waren.kopieren(k),
              })} />
            </div>
            <div className="on-felder on-felder-3">
              <Feld label={`Menge${mat?.unit ? ` (${mat.unit})` : ''}`} zahl value={row.quantity}
                onChange={v => material.update(i, { quantity: v })} />
              <Rechenwert label="Preis" betrag={preis} />
              <Rechenwert label="Total" betrag={total} />
            </div>
            {row.optional && <p className="on-karte-fuss"><Marke ton="warn">Option</Marke>erscheint mit Preis auf der Offerte, zählt nicht ins Total</p>}
          </div>
        )
      })}

      <WarenKnoepfe pdf={pdf} pdfFileRef={pdfFileRef} filterOffen={filterOffen}
        filterAktiv={!!(lieferant || gruppe)} onFilter={() => setFilterOffen(o => !o)}
        vorne={<>
          <button type="button" className="admin-btn admin-btn-secondary admin-btn-sm"
            onClick={() => waren.anhaengenKatalog({ ...LEERE_KATALOGZEILE })}>+ Katalog-Artikel</button>
          <button type="button" className="admin-btn admin-btn-secondary admin-btn-sm"
            onClick={() => waren.anhaengenFrei({ ...LEERE_FREIE_ZEILE })}>+ Freie Position</button>
        </>} />
      {filterOffen && <KatalogFilter master={master} lieferant={lieferant} gruppe={gruppe}
        setLieferant={setLieferant} setGruppe={setGruppe} />}
      {pdf.pdfError && <div className="admin-alert admin-alert-error" role="alert">{pdf.pdfError}</div>}
    </section>
  )
}
