// Maske «Offerte neu» beim Bearbeiten einer bestehenden Offerte (Beta `offerte_neu`,
// docs/specs/offerte-neu.md §7): dieselbe Gliederung in drei Blöcken mit Kalkulation
// wie beim Erstellen. Zustand, Entwurf, Kunde und Speichern bleiben in QuoteEditForm —
// wie OfferteNeuMaske ist das nur eine andere Ansicht derselben Zeilen; wer das
// Feature ausschaltet, landet mit denselben Daten in der alten Maske.
//
// Unterschiede zum Erstellen: aufgelöste Materialzeilen statt Artikelnummern, der
// Lohnansatz ist ein Feld, Fahrspesen sind die gespeicherten Zeilen, und der
// Projekt-Rabatt wird nicht vorbelegt (beim Bearbeiten gilt, was im Feld steht).
// Gerechnet wird über `POST /admin/quotes/{id}/preview`, denselben Weg wie das PATCH.

import type { RefObject } from 'react'
import type { Reorder } from '../../QuoteRowControls'
import type { QuoteMasterData } from '../useQuoteMasterData'
import type { RowList } from '../useRowList'
import type {
  EditChargeRow, EditExtraRow, EditFreeRow, EditLaborRow, EditTravelRow, InstallationRow, SpecialRow,
} from '../quoteTypes'
import { ArbeitBlock } from './ArbeitBlock'
import { KalkulationsBlock } from './Kalkulation'
import type { RabattFelder, SkontoFelder } from './Kalkulation'
import { rabattHinweis } from './kalkulationText'
import { PauschalenBlock } from './PauschalenBlock'
import type { OffertenVorschau } from './useOffertenVorschau'
import { WarenBlockBearbeiten } from './WarenBlockBearbeiten'
import type { PdfEinlesen } from './WarenTeile'
import './offerteNeu.css'

export interface OfferteNeuBearbeitenProps {
  vorschau: OffertenVorschau
  master: QuoteMasterData
  labor: RowList<EditLaborRow>
  material: RowList<EditFreeRow>
  extraProducts: RowList<EditExtraRow>
  extraCharges: RowList<EditChargeRow>
  travel: RowList<EditTravelRow>
  installation: RowList<InstallationRow>
  special: RowList<SpecialRow>
  materialReorder: Reorder
  extraReorder: Reorder
  pdf: PdfEinlesen
  pdfFileRef: RefObject<HTMLInputElement | null>
  rabatte: RabattFelder
  skonto: SkontoFelder
  kalkulationRef: RefObject<HTMLElement | null>
}

export function OfferteNeuBearbeiten(p: OfferteNeuBearbeitenProps) {
  const { vorschau: v, rechnet, fehler } = p.vorschau
  return (
    <div className="on-maske">
      <ArbeitBlock modus="bearbeiten" labor={p.labor} roles={p.master.roles} montageEnabled={p.master.montageEnabled}
        summe={v?.arbeit.summe ?? null} rabattHinweis={rabattHinweis(v?.arbeit)} />
      <WarenBlockBearbeiten material={p.material} extraProducts={p.extraProducts} master={p.master}
        materialReorder={p.materialReorder} extraReorder={p.extraReorder}
        summe={v?.waren.summe ?? null} rabattHinweis={rabattHinweis(v?.waren)} pdf={p.pdf} pdfFileRef={p.pdfFileRef} />
      <PauschalenBlock installation={p.installation} extraCharges={p.extraCharges} special={p.special}
        master={p.master} fahrtZeilen={p.travel} summe={v?.pauschalen.summe ?? null} />
      <KalkulationsBlock vorschau={v} rechnet={rechnet} fehler={fehler} rabatte={p.rabatte}
        skonto={p.skonto} blockRef={p.kalkulationRef} bearbeiten />
    </div>
  )
}
