// Teile des Blocks «Waren», die Erstellen (WarenBlock) und Bearbeiten
// (WarenBlockBearbeiten) gemeinsam haben: die Karte einer freien Position, das
// Zeilen-Menü und die Knopfleiste mit Lieferanten-PDF und Katalogfilter.
// docs/specs/offerte-neu.md §4, §7.

import type { ReactNode, RefObject } from 'react'
import { AutoGrowTextarea } from '../../QuoteRowControls'
import type { Reorder } from '../../useReorder'
import { lineTotal, parseNum, round2 } from '../../../utils/quotePricing'
import { fmtCHF } from '../../../utils/format'
import type { ConfirmedPosition } from '../../pdfExtractionRows'
import { BonusBaseHint, MaterialFilters } from '../QuoteFieldsets'
import type { QuoteMasterData } from '../useQuoteMasterData'
import { Feld, Marke, Rechenwert, ZeilenMenu } from './Bausteine'
import { zeilenAktionen } from './zeilenAktionen'

/** Lieferanten-PDF und «Mit Unter-Positionen» (useQuotePdfImport) — einzeln
 *  durchgereicht wie bei ExtraProductsFieldset, nicht als ganzes Hook-Objekt: es trägt
 *  eine Ref, und die darf beim Rendern nicht gelesen werden (react-hooks/refs). Die
 *  Ref selbst kommt deshalb als eigenes Prop (`pdfFileRef`). */
export interface PdfEinlesen {
  uploading: boolean
  /** Name der Datei, die gerade gelesen wird. */
  datei: string
  pdfError: string
  /** Erfolgsmeldung nach «Übernehmen», sonst leer. */
  fertig: string
  onPick: (e: React.ChangeEvent<HTMLInputElement>) => void
  onManuell: () => void
}

/** Gemeinsame Form der freien Zeilen beider Masken (ExtraProductRow, EditFreeRow,
 *  EditExtraRow). EK und Aufschlag gibt es nur bei den Produktzeilen. */
export interface FreieZeile {
  description: string
  quantity: string
  unit: string
  unit_price: string
  optional?: boolean
  ek?: string
  margin_pct?: string
  supplier_id?: string | null
  positions?: ConfirmedPosition[]
  /** Preis vor dem Werkora Bonus (nur beim Bearbeiten), siehe BonusBaseHint. */
  bonusBaseUnitPrice?: number
}

/** Karte einer Position mit eigenem Preis: freie Position, Lieferanten-Produkt oder —
 *  beim Bearbeiten — eine gespeicherte Materialzeile (`mitEk` aus, Marke «Material»). */
export function FreiePositionKarte({ row, i, anzahl, reorder, optionalEnabled, onUpdate, onRemove, onKopieren, mitEk = true, marke }: {
  row: FreieZeile
  i: number
  anzahl: number
  reorder: Reorder
  optionalEnabled: boolean
  onUpdate: (patch: Partial<FreieZeile>) => void
  onRemove: () => void
  onKopieren?: () => void
  mitEk?: boolean
  marke?: string
}) {
  const ek = mitEk ? parseNum(row.ek ?? '') : 0
  const preis = parseNum(row.unit_price)
  const menge = parseNum(row.quantity)
  const vonLieferant = !!(row.supplier_id || row.positions?.length)
  const margeZeigen = ek > 0 && preis > 0
  return (
    <div className="on-karte" {...reorder.rowProps(i)}>
      <div className="on-karte-kopf">
        <AutoGrowTextarea className="admin-form-input on-karte-haupt" placeholder="Bezeichnung"
          value={row.description} onChange={v => onUpdate({ description: v })} />
        <Marke ton="akzent">{marke ?? (vonLieferant ? 'Lieferant' : 'Frei')}</Marke>
        <ZeilenMenu aktionen={zeilenAktionen(i, anzahl, reorder, {
          optionalEnabled, optional: !!row.optional,
          onOptional: v => onUpdate({ optional: v }), onRemove, onKopieren,
        })} />
      </div>
      <div className="on-felder on-felder-3">
        <Feld label="Menge" zahl value={row.quantity} onChange={v => onUpdate({ quantity: v })} />
        <Feld label="Einheit" value={row.unit} onChange={v => onUpdate({ unit: v })} />
        {mitEk && (
          <>
            <Feld label="EK" zahl value={row.ek ?? ''}
              title="Einkaufspreis — füllt mit dem Aufschlag den Preis (aufgerundet auf 0.05)"
              onChange={v => onUpdate({ ek: v })} />
            <Feld label="Aufschlag %" zahl value={row.margin_pct ?? ''}
              onChange={v => onUpdate({ margin_pct: v })} />
          </>
        )}
        <Feld label="Preis/Einheit" zahl value={row.unit_price} berechnet={ek > 0}
          title={ek > 0 ? 'Aus EK × Aufschlag — überschreibbar' : 'Verkaufspreis je Einheit'}
          onChange={v => onUpdate({ unit_price: v })} />
        <Rechenwert label="Total" betrag={row.unit_price.trim() ? lineTotal(menge, preis) : null} />
      </div>
      {(margeZeigen || row.optional || row.bonusBaseUnitPrice !== undefined) && (
        <p className="on-karte-fuss">
          {row.optional && <Marke ton="warn">Option</Marke>}
          {margeZeigen && <>Marge {fmtCHF(round2(preis - ek))} je {row.unit || 'Einheit'} </>}
          <BonusBaseHint base={row.bonusBaseUnitPrice} />
        </p>
      )}
    </div>
  )
}

/** Knopfleiste unter den Waren: block-eigene Knöpfe vorne, dann PDF und Filter. */
export function WarenKnoepfe({ vorne, pdf, pdfFileRef, filterOffen, filterAktiv, onFilter }: {
  vorne: ReactNode
  pdf: PdfEinlesen
  pdfFileRef: RefObject<HTMLInputElement | null>
  filterOffen: boolean
  filterAktiv: boolean
  onFilter: () => void
}) {
  return (
    <div className="on-knoepfe">
      {vorne}
      <button type="button" className="admin-btn admin-btn-secondary admin-btn-sm" onClick={pdf.onManuell} disabled={pdf.uploading}
        title="Produkt mit Einkaufspreis, Aufschlag und Unter-Positionen erfassen — wie beim PDF, nur von Hand">
        + Mit Unter-Positionen
      </button>
      <input ref={pdfFileRef} type="file" accept=".pdf" hidden onChange={pdf.onPick} disabled={pdf.uploading} />
      <button type="button" className="admin-btn admin-btn-secondary admin-btn-sm" disabled={pdf.uploading}
        onClick={() => pdfFileRef.current?.click()}>
        {pdf.uploading ? 'Wird gelesen…' : 'Lieferanten-PDF'}
      </button>
      <button type="button" className="admin-btn admin-btn-secondary admin-btn-sm on-knopf-leise"
        aria-expanded={filterOffen} onClick={onFilter}>
        Katalog filtern{filterAktiv ? ' ●' : ''}
      </button>
    </div>
  )
}

/** Lieferant/Warengruppe für die Katalogauswahl, aufklappbar. */
export function KatalogFilter({ master, lieferant, gruppe, setLieferant, setGruppe }: {
  master: QuoteMasterData
  lieferant: string
  gruppe: string
  setLieferant: (v: string) => void
  setGruppe: (v: string) => void
}) {
  return (
    <div className="on-filter">
      <MaterialFilters supplierOptions={master.supplierOptions} categories={master.categories}
        supplierFilter={lieferant} categoryFilter={gruppe}
        onSupplierChange={setLieferant} onCategoryChange={setGruppe} labelled />
    </div>
  )
}
