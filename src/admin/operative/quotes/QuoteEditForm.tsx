// Bestehende Offerte bearbeiten (Charge H2 — aus QuotesScreen.tsx herausgelöst).
//
// Unterschied zum Erstellen: kein Katalog-Material — die gespeicherte Offerte
// trägt aufgelöste Zeilen ohne Artikelnummer. Dafür ist der Rechnungsempfänger
// änderbar und Fahrtkosten sind eigene Zeilen. Ungespeicherte Änderungen hält ein
// eigener localStorage-Entwurf je Offerte fest (quoteEditDraft.ts, seit WS-28).
//
// Beta «Offerte neu» (docs/specs/offerte-neu.md §7): mit dem Flag zeigt die Maske die
// Positionen in der neuen Gliederung mit Live-Kalkulation (neu/OfferteNeuBearbeiten).
// Zustand, Entwurf, Kunde und Speichern bleiben hier — nur die Ansicht wechselt.

import { useEffect, useRef, useState } from 'react'
import { updateQuote } from '../../../api/admin/quotes'
import type { QuoteDetail } from '../../../api/admin/quotes'
import { useKundenstamm } from '../useKundenstamm'
import { fmtCHF } from '../../utils/format'
import { factorToPct } from '../../utils/quotePricing'
import { InfoHint } from '../../components/InfoHint'
import { CustomerCombobox } from '../CustomerCombobox'
import { MaterialCombobox } from '../MaterialCombobox'
import { PdfExtractionReviewModal } from '../PdfExtractionReviewModal'
import type { ConfirmedExtraProduct } from '../pdfExtractionRows'
import { DescPriceFieldset, DiscountsFieldset, SkontoFieldset } from '../QuoteFormParts'
import { skontoValidationError } from '../quoteFormPruefung'
import { AutoGrowTextarea, RowReorder } from '../QuoteRowControls'
import { useReorder } from '../useReorder'
import { ZeilenFeld } from '../ZeilenFeld'
import { BonusBaseHint, ExtraProductsFieldset, InstallationFieldset, LaborFieldset, MaterialFilters, MaterialLegend, OPTIONAL_HINT, QuoteTextFields, SpecialPositionsFieldset } from './QuoteFieldsets'
import { CHECKBOX_LABEL_STYLE, FIELDSET_STYLE, LEGEND_STYLE } from './quoteFieldsetStyles'
import { buildEditQuotePayload, specialModeFromUnit } from './quotePayload'
import type { EditQuoteInput } from './quotePayload'
import {
  fingerprint, loadQuoteEditDraft, quoteEditDraftKey, removeQuoteEditDraft, saveQuoteEditDraft,
} from './quoteEditDraft'
import type { QuoteEditDraftData } from './quoteEditDraft'
import { applyEkMargin } from './quoteRows'
import { useQuoteMasterData } from './useQuoteMasterData'
import { useQuotePdfImport } from './useQuotePdfImport'
import { useRowList } from './useRowList'
import { Summenleiste } from './neu/Kalkulation'
import { OfferteNeuBearbeiten } from './neu/OfferteNeuBearbeiten'
import { useOffertenVorschau } from './neu/useOffertenVorschau'
import type {
  EditChargeRow, EditExtraRow, EditFreeRow, EditLaborRow, EditTravelRow, InstallationRow, SpecialRow,
} from './quoteTypes'

interface Props {
  quote: QuoteDetail
  onDone: (warning?: string) => void
  onCancel: () => void
  onDirtyChange?: (dirty: boolean) => void
}

export function QuoteEditForm({ quote, onDone, onCancel, onDirtyChange }: Props) {
  const master = useQuoteMasterData()

  const labor = useRowList<EditLaborRow>(() =>
    quote.labor_items.map(i => ({ description: i.description, quantity: String(i.quantity), unit_price: String(i.unit_price), hidden: !!i.hidden })))
  const material = useRowList<EditFreeRow>(() =>
    quote.material_items.map(i => ({
      description: i.description, quantity: String(i.quantity), unit: i.unit,
      unit_price: String(i.unit_price), optional: !!i.optional,
      bonusBaseUnitPrice: i.werkora_bonus_base_unit_price,
      bonusBaseTotalPrice: i.werkora_bonus_base_total_price,
    })))
  const extraProducts = useRowList<EditExtraRow>(() =>
    quote.extra_product_items.map(i => ({
      description: i.description, quantity: String(i.quantity), unit: i.unit,
      unit_price: String(i.unit_price), optional: !!i.optional,
      ek: i.ek_price != null ? String(i.ek_price) : undefined,
      margin_pct: i.margin_factor != null ? String(factorToPct(i.margin_factor)) : undefined,
      supplier_id: i.supplier_id, category: i.category, positions: i.positions,
      gruppe: i.gruppe ?? undefined,
      bonusBaseUnitPrice: i.werkora_bonus_base_unit_price,
      bonusBaseTotalPrice: i.werkora_bonus_base_total_price,
    })), applyEkMargin)
  const extraCharges = useRowList<EditChargeRow>(() =>
    quote.extra_charge_items.map(i => ({
      description: i.description, total_price: String(i.total_price),
      werkora_bonus: i.werkora_bonus,
    })))
  const travel = useRowList<EditTravelRow>(() =>
    quote.travel_items.map(i => ({ description: i.description, total_price: String(i.total_price) })))
  const installation = useRowList<InstallationRow>(() =>
    quote.installation_items.map(i => ({ description: i.description, unit_price: String(i.unit_price) })))
  // Das Preismodell steht nicht in der gespeicherten Position — es steckt in ihrer
  // Einheit: 'h' = Stundenansatz, 'Stk' = Stückpreis, alles andere ('Pau') = Pauschale.
  // Deshalb ist SPECIAL_UNIT in quotePayload.ts die eine Stelle, die beide Richtungen
  // festlegt; wer dort eine Einheit ändert, macht Altpositionen hier zu Pauschalen.
  const special = useRowList<SpecialRow>(() =>
    (quote.special_items || []).map(i => {
      const mode = specialModeFromUnit(i.unit)
      return {
        description: i.description,
        mode,
        unit_price: String(i.unit_price),
        hours: mode === 'pauschal' ? '' : String(i.quantity),
      }
    }))

  const [laborDiscount, setLaborDiscount] = useState(String(quote.labor_discount_pct || ''))
  const [materialDiscount, setMaterialDiscount] = useState(String(quote.material_discount_pct || ''))
  // Fixpreis (brutto inkl. MwSt). Leer = keiner; gesetzt ersetzt er den Material-Rabattsatz.
  const [fixedPrice, setFixedPrice] = useState(quote.fixed_price != null ? String(quote.fixed_price) : '')
  // Gespeicherter %-Satz = Skonto war an. Ein eigenes DB-Feld braucht es dafür nicht:
  // quotes.skonto_pct IS NULL ist seit jeher die Aussage "kein Skonto".
  const [skontoActive, setSkontoActive] = useState(quote.skonto_pct != null)
  const [skontoPct, setSkontoPct] = useState(quote.skonto_pct != null ? String(quote.skonto_pct) : '')
  const [skontoDays, setSkontoDays] = useState(quote.skonto_days != null ? String(quote.skonto_days) : '')
  const [skontoError, setSkontoError] = useState('')
  const [notes, setNotes] = useState(quote.notes || '')
  const [productDescription, setProductDescription] = useState(quote.product_description || '')
  // Kunde der Offerte: beim Erstellen vom Projekt übernommen, hier unabhängig davon
  // änderbar. Ein Wechsel hängt nur diese Offerte um — Projekt, Rapporte und
  // Rechnungen bleiben, wo sie sind.
  const [customerId, setCustomerId] = useState(quote.customer_id ?? '')
  // Offerten-Typ (Feature richtofferte). Nachträglich umstellbar, solange die Offerte
  // nie versendet wurde: welcher Typ es wird, entscheidet sich oft erst beim
  // Ausfüllen. Ist sie einmal draussen, hat der Kunde ein PDF mit dem alten Titel —
  // dann bleibt der Typ stehen (das Backend prüft dasselbe noch einmal).
  // Massgeblich ist `sent_at`, NICHT der Status: den setzt jedes Speichern auf
  // 'entwurf' zurück, eine Statusprüfung wäre in zwei Schritten zu umgehen.
  const [quoteType, setQuoteType] = useState<'offerte' | 'richtofferte'>(
    quote.quote_type === 'richtofferte' ? 'richtofferte' : 'offerte')
  const typeSwitchable = master.richtoffAvailable && !quote.sent_at

  const customers = useKundenstamm()
  const [materialSupplierFilter, setMaterialSupplierFilter] = useState('')
  const [materialCategoryFilter, setMaterialCategoryFilter] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const pdf = useQuotePdfImport((confirmed: ConfirmedExtraProduct[]) => {
    extraProducts.append(confirmed.map(c => ({
      description: c.description,
      quantity: String(c.quantity),
      unit: c.unit,
      unit_price: String(c.unit_price),
      ek: String(c.ek_price),
      margin_pct: String(factorToPct(c.margin_factor)),
      supplier_id: c.supplier_id,
      category: c.category,
      positions: c.positions,
      gruppe: c.gruppe,
    })))
  })

  // Verschieben (Griff + ▲/▼) für Material- und Freie-Positions-Zeilen.
  const materialReorder = useReorder(material.set)
  const extraReorder = useReorder(extraProducts.set)

  // ── Dirty-Check ──
  // Der Aufrufer (Projekt-Dialog) erfährt darüber, ob ein Klick neben das Fenster
  // etwas wegwerfen würde. Alle Felder stammen aus `quote` und werden nicht
  // nachgeladen — der erste Render taugt darum als Vergleichswert.
  const editData: QuoteEditDraftData = {
    laborRows: labor.rows, materialRows: material.rows, extraProducts: extraProducts.rows,
    extraCharges: extraCharges.rows, travelRows: travel.rows, installationRows: installation.rows,
    specialRows: special.rows, laborDiscount, materialDiscount, fixedPrice, skontoActive, skontoPct,
    skontoDays, notes, productDescription, customerId, quoteType,
  }
  const editSnapshot = JSON.stringify(editData)
  // useState statt useRef: der Startwert wird nur beim ersten Render berechnet
  // und darf im Render gelesen werden.
  const [initialSnapshot] = useState(editSnapshot)
  const isDirty = editSnapshot !== initialSnapshot
  useEffect(() => { onDirtyChange?.(isDirty) }, [isDirty, onDirtyChange])

  // ── Entwurf (WS-28) ──
  // Wird die Maske abgebaut, ohne dass jemand «Abbrechen» drückt — die Sitzung
  // läuft ab und die App springt aufs Login —, sollen die Änderungen beim
  // nächsten Öffnen wieder da sein. Details in quoteEditDraft.ts.
  const draftKey = quoteEditDraftKey(quote.id)
  const [base] = useState(() => fingerprint(initialSnapshot))
  // Einmal beim Öffnen gelesen. `stale`: die Offerte wurde seit dem Entwurf
  // gespeichert — dann nicht still übernehmen, sondern fragen.
  const [draft, setDraft] = useState(() => {
    const stored = loadQuoteEditDraft(draftKey)
    return stored ? { savedAt: stored.savedAt, data: stored.data, stale: stored.base !== base } : null
  })

  function applyData(d: QuoteEditDraftData) {
    labor.reset(d.laborRows); material.reset(d.materialRows); extraProducts.reset(d.extraProducts)
    extraCharges.reset(d.extraCharges); travel.reset(d.travelRows); installation.reset(d.installationRows)
    special.reset(d.specialRows)
    setLaborDiscount(d.laborDiscount); setMaterialDiscount(d.materialDiscount); setFixedPrice(d.fixedPrice)
    setSkontoActive(d.skontoActive); setSkontoPct(d.skontoPct); setSkontoDays(d.skontoDays)
    setNotes(d.notes); setProductDescription(d.productDescription); setCustomerId(d.customerId)
    setQuoteType(d.quoteType)
  }

  // Passender Entwurf: ohne Rückfrage übernehmen («Entwurf zuerst», wie beim Erstellen).
  useEffect(() => {
    if (draft && !draft.stale) applyData(draft.data)
    // Nur beim Öffnen — danach schreibt die Maske selbst.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Laufend festhalten. Solange ein veralteter Entwurf auf Antwort wartet, bleibt
  // er unangetastet — sonst ginge er schon beim Öffnen verloren.
  const draftPending = draft?.stale === true
  useEffect(() => {
    if (draftPending) return
    if (isDirty) saveQuoteEditDraft(draftKey, { savedAt: Date.now(), base, data: JSON.parse(editSnapshot) })
    else removeQuoteEditDraft(draftKey)
  }, [draftKey, base, editSnapshot, isDirty, draftPending])

  function takeStaleDraft() {
    if (!draft) return
    applyData(draft.data)
    setDraft({ ...draft, stale: false })
  }

  function discardDraft() {
    removeQuoteEditDraft(draftKey)
    // Nur ein übernommener Entwurf steht in den Feldern. Beim veralteten zeigt die
    // Maske den gespeicherten Stand — und womöglich schon neue Eingaben, die
    // «Verwerfen» (gemeint ist der alte Entwurf) nicht anrühren darf.
    if (draft && !draft.stale) applyData(JSON.parse(initialSnapshot) as QuoteEditDraftData)
    setDraft(null)
  }

  function cancel() {
    removeQuoteEditDraft(draftKey)
    onCancel()
  }

  // Katalog-Material an die (Freitext-)Materialliste anhängen: art_nr wird beim
  // Bearbeiten NICHT gespeichert (das PATCH erwartet aufgelöste Zeilen), daher lösen
  // wir Name + VK (calc_vk, sonst unit_price) client-seitig auf.
  function addCatalogMaterial(artNr: string) {
    const m = master.materials.find(x => String(x.art_nr) === String(artNr))
    if (!m) return
    material.add({
      description: m.name,
      quantity: '1',
      unit: m.unit || 'Stk',
      unit_price: String(m.calc_vk ?? m.unit_price ?? 0),
    })
  }

  // Ein Payload für Speichern und Live-Kalkulation — sonst rechnete die Summenleiste
  // mit etwas anderem, als dann gespeichert wird.
  function payloadInput(): EditQuoteInput {
    return {
      laborRows: labor.rows,
      materialRows: material.rows,
      extraProducts: extraProducts.rows,
      extraCharges: extraCharges.rows,
      travelRows: travel.rows,
      installationRows: installation.rows,
      specialRows: special.rows,
      laborDiscount, materialDiscount, fixedPrice,
      skontoActive, skontoPct, skontoDays, notes, productDescription, customerId,
      quoteType: typeSwitchable ? quoteType : undefined,
    }
  }
  const neu = master.offerteNeu
  const vorschau = useOffertenVorschau(neu ? vorschauPayload(buildEditQuotePayload(payloadInput())) : null, quote.id)
  const kalkulationRef = useRef<HTMLElement>(null)

  async function handleSave() {
    // Wie im Erstell-Formular: angehaktes, aber leeres Skonto ist ein Fehler, kein
    // stilles "kein Skonto". Vor setSaving, damit der Knopf nicht kurz blockiert.
    const skontoMsg = skontoValidationError(skontoActive, skontoPct, skontoDays)
    if (skontoMsg) { setSkontoError(skontoMsg); setError(skontoMsg); return }
    setSkontoError('')
    setSaving(true)
    setError('')
    try {
      const updated = await updateQuote(quote.id, buildEditQuotePayload(payloadInput()))
      // Per OCR eingelesene Lieferanten-PDFs als Projekt-Datei ablegen (Kategorie
      // 'bestellungen'). Best-effort — die Offerte ist zu diesem Zeitpunkt gespeichert.
      if (quote.project_id && pdf.hasSupplierDocs) await pdf.fileSupplierDocs(quote.project_id)
      removeQuoteEditDraft(draftKey)
      onDone(updated.fixed_price_missed ? `Gespeichert — aber der Fixpreis geht nicht auf: Total der Offerte ist CHF ${fmtCHF(updated.total_amount ?? 0)}, nicht der eingegebene Fixpreis. Bitte prüfen.` : undefined)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Fehler beim Speichern')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="admin-table-wrap" style={{ padding: 24 }}>
      <button className="admin-btn admin-btn-secondary admin-btn-sm" onClick={cancel} disabled={saving} style={{ marginBottom: 12 }}>← Zurück</button>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', margin: '0 0 4px' }}>
        <h3 style={{ margin: 0 }}>{quoteType === 'richtofferte' ? 'Richtofferte bearbeiten' : 'Offerte bearbeiten'}</h3>
        {/* Derselbe Umschalter wie im Erstell-Formular — hier zusätzlich an den
            Entwurfs-Status gebunden. Ein Wechsel wirkt erst mit dem Speichern; dann
            entsteht das PDF ohnehin neu, mit Titel und Schlusstext des neuen Typs. */}
        {typeSwitchable && (
          <div role="group" aria-label="Offerten-Typ" style={{ display: 'inline-flex', border: '1px solid var(--border)', borderRadius: 'var(--radius-sm)', overflow: 'hidden' }}>
            {(['offerte', 'richtofferte'] as const).map(t => (
              <button
                key={t}
                type="button"
                onClick={() => setQuoteType(t)}
                className={`admin-btn admin-btn-sm ${quoteType === t ? 'admin-btn-primary' : 'admin-btn-secondary'}`}
                style={{ borderRadius: 0, border: 'none' }}
              >
                {t === 'offerte' ? 'Offerte' : 'Richtofferte'}
              </button>
            ))}
          </div>
        )}
      </div>
      {/* Die Überschrift trägt den Typ in jedem Fall — auch wenn der Umschalter
          fehlt (Feature aus, Offerte versendet): sonst wäre in der Maske nicht zu
          sehen, was auf dem PDF des Kunden steht. */}
      <div style={{ color: 'var(--muted)', fontSize: 13, marginBottom: 20 }}>{quote.quote_number} · {quote.project_name}</div>

      {error && <div className="admin-alert admin-alert-error" style={{ marginBottom: 16 }}>{error}</div>}

      {/* Entwurf aus einer früheren, nicht gespeicherten Bearbeitung. Passt er zur
          gespeicherten Offerte, sind die Felder schon gefüllt (reiner Hinweis);
          wurde sie seither gespeichert, entscheidet der Nutzer. */}
      {draft && (
        <div style={{ marginBottom: 16, padding: '12px 14px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border)', background: 'var(--surface-2)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', textAlign: 'left' }}>
          <span style={{ fontSize: 13 }}>
            {draft.stale
              ? <>Es gibt ungespeicherte Änderungen{fmtDraftTime(draft.savedAt)}. Die Offerte wurde seither gespeichert — übernehmen ersetzt den gespeicherten Stand in der Maske.</>
              : <>Ungespeicherte Änderungen{fmtDraftTime(draft.savedAt)} wiederhergestellt.</>}
          </span>
          <div style={{ display: 'flex', gap: 8 }}>
            {draft.stale && (
              <button type="button" className="admin-btn admin-btn-primary admin-btn-sm" onClick={takeStaleDraft}>Übernehmen</button>
            )}
            <button type="button" className="admin-btn admin-btn-secondary admin-btn-sm" onClick={discardDraft}>Verwerfen</button>
          </div>
        </div>
      )}

      {/* Kunde — eigenständig gegenüber dem Projektkunden. overflow:visible, damit
          das Combobox-Dropdown nicht am fieldset abgeschnitten wird. */}
      <fieldset style={{ ...FIELDSET_STYLE, overflow: 'visible' }}>
        <legend style={LEGEND_STYLE}>Kunde</legend>
        <div className="admin-form-group">
          <label className="admin-form-label">
            Rechnungsempfänger
            <InfoHint text="Gilt nur für diese Offerte. Ein Wechsel hängt das Projekt nicht um — Rapporte und Rechnungen bleiben beim Projektkunden." />
          </label>
          <CustomerCombobox customers={customers} value={customerId} onChange={setCustomerId} />
          {!customerId && quote.customer_name && (
            <div style={{ marginTop: 6, fontSize: 13, color: 'var(--muted)' }}>
              Aktuell auf der Offerte: <strong>{quote.customer_name}</strong> — noch keinem
              Kundenstamm-Eintrag zugeordnet. Ohne Auswahl bleibt dieser Text stehen.
            </div>
          )}
        </div>
      </fieldset>

      {neu ? (
        <OfferteNeuBearbeiten
          vorschau={vorschau}
          master={master}
          labor={labor} material={material} extraProducts={extraProducts}
          extraCharges={extraCharges} travel={travel} installation={installation} special={special}
          materialReorder={materialReorder} extraReorder={extraReorder}
          pdf={{ uploading: pdf.uploading, pdfError: pdf.pdfError, onPick: pdf.handlePdfUpload, onManuell: pdf.openManualEntry }}
          pdfFileRef={pdf.fileRef}
          rabatte={{
            lohn: laborDiscount, waren: materialDiscount, fixpreis: fixedPrice,
            setLohn: setLaborDiscount, setWaren: setMaterialDiscount, setFixpreis: setFixedPrice,
          }}
          skonto={{
            aktiv: skontoActive, pct: skontoPct, tage: skontoDays, fehler: skontoError,
            setAktiv: v => { setSkontoActive(v); setSkontoError('') },
            setPct: v => { setSkontoPct(v); setSkontoError('') },
            setTage: v => { setSkontoDays(v); setSkontoError('') },
          }}
          kalkulationRef={kalkulationRef}
        />
      ) : (<>
      <LaborFieldset
        rows={labor.rows}
        roles={master.roles}
        montageEnabled={master.montageEnabled}
        onRoleChange={(i, name) => {
          const role = master.roles.find(r => r.name === name)
          labor.update(i, role
            ? { description: name, unit_price: String(role.hourly_rate) }
            : { description: name })
        }}
        onQuantityChange={(i, v) => labor.update(i, { quantity: v })}
        onHiddenChange={(i, v) => labor.update(i, { hidden: v })}
        onRemove={labor.remove}
        onAdd={() => labor.add({ description: '', quantity: '', unit_price: '', hidden: false })}
        rateField={(row, i) => (
          <ZeilenFeld titel="CHF/h" kopf={i === 0} style={{ flex: 1 }}>
            <input className="admin-form-input" placeholder="CHF/h" aria-label="CHF/h" value={row.unit_price}
              onChange={e => labor.update(i, { unit_price: e.target.value })} />
          </ZeilenFeld>
        )}
      />

      {/* Material: aufgelöste Zeilen. Der Katalog hängt unten als Picker dran —
          er löst Name und VK client-seitig auf, weil das PATCH keine art_nr kennt. */}
      <fieldset style={FIELDSET_STYLE}>
        <MaterialLegend />
        {material.rows.map((row, i) => (
          <div key={i} className="quote-row" {...materialReorder.rowProps(i)}>
            <RowReorder index={i} count={material.rows.length} moveRow={materialReorder.moveRow} handleProps={materialReorder.handleProps} />
            <ZeilenFeld titel="Bezeichnung" kopf={i === 0} className="quote-main" style={{ flex: 3, minWidth: 180 }}>
              <AutoGrowTextarea className="admin-form-input" placeholder="Bezeichnung" value={row.description}
                onChange={v => material.update(i, { description: v })} />
            </ZeilenFeld>
            <ZeilenFeld titel="Menge" kopf={i === 0} style={{ flex: 1, minWidth: 60 }}>
              <input className="admin-form-input" placeholder="Menge" aria-label="Menge" value={row.quantity}
                onChange={e => material.update(i, { quantity: e.target.value })} />
            </ZeilenFeld>
            <ZeilenFeld titel="Einheit" kopf={i === 0} style={{ flex: 1, minWidth: 60 }}>
              <input className="admin-form-input" placeholder="Einheit" aria-label="Einheit" value={row.unit}
                onChange={e => material.update(i, { unit: e.target.value })} />
            </ZeilenFeld>
            <ZeilenFeld titel="Preis/Einheit" kopf={i === 0} style={{ flex: 1, minWidth: 80 }}>
              <input className="admin-form-input" placeholder="CHF/Stk" aria-label="Preis/Einheit" value={row.unit_price}
                onChange={e => material.update(i, { unit_price: e.target.value })} />
            </ZeilenFeld>
            <BonusBaseHint base={row.bonusBaseUnitPrice} />
            {master.optionalEnabled && (
              <label style={CHECKBOX_LABEL_STYLE} title={OPTIONAL_HINT}>
                <input type="checkbox" checked={!!row.optional} onChange={e => material.update(i, { optional: e.target.checked })} />
                Option
              </label>
            )}
            <button className="admin-btn admin-btn-danger admin-btn-sm" onClick={() => material.remove(i)}>✕</button>
          </div>
        ))}
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', marginTop: 4 }}>
          <button className="admin-btn admin-btn-secondary admin-btn-sm"
            onClick={() => material.add({ description: '', quantity: '', unit: 'Stk', unit_price: '' })}>+ Materialposition</button>
          <div style={{ flex: 1, minWidth: 220, display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            <MaterialFilters
              supplierOptions={master.supplierOptions}
              categories={master.categories}
              supplierFilter={materialSupplierFilter}
              categoryFilter={materialCategoryFilter}
              onSupplierChange={setMaterialSupplierFilter}
              onCategoryChange={setMaterialCategoryFilter}
              labelled
            />
            <div style={{ flexBasis: '100%', minWidth: 220 }}>
              <MaterialCombobox
                materials={master.materials}
                supplierMap={master.supplierMap}
                supplierFilter={materialSupplierFilter}
                categoryFilter={materialCategoryFilter}
                value=""
                onChange={artNr => { if (artNr) addCatalogMaterial(artNr) }}
              />
            </div>
          </div>
        </div>
      </fieldset>

      <ExtraProductsFieldset
        rows={extraProducts.rows}
        optionalEnabled={master.optionalEnabled}
        reorder={extraReorder}
        onUpdate={extraProducts.update}
        onRemove={extraProducts.remove}
        onAdd={() => extraProducts.add({ description: '', quantity: '1', unit: 'Stk', unit_price: '' })}
        uploading={pdf.uploading}
        pdfError={pdf.pdfError}
        fileRef={pdf.fileRef}
        onPickPdf={pdf.handlePdfUpload}
      />

      <DescPriceFieldset
        title="Sonderaufwände"
        rows={extraCharges.rows}
        onChange={extraCharges.reset}
        addLabel="+ Sonderaufwand"
      />

      <DescPriceFieldset
        title="Fahrtkosten"
        rows={travel.rows}
        onChange={travel.reset}
        addLabel="+ Fahrtkosten"
        defaultDescription="Fahrtpauschale"
      />

      <InstallationFieldset
        rows={installation.rows}
        templates={master.installationTemplates}
        onChange={installation.reset}
      />

      {/* Sonderpositionen: rendert wenn Feature aktiv ODER bereits Positionen
          vorhanden sind — eine alte Offerte darf ihre Zeilen nicht verlieren,
          nur weil das Flag inzwischen aus ist. */}
      {(master.specialEnabled || special.rows.length > 0) && (
        <SpecialPositionsFieldset
          rows={special.rows}
          templates={master.specialTemplates}
          onChange={special.reset}
        />
      )}

      <DiscountsFieldset
        laborDiscount={laborDiscount}
        materialDiscount={materialDiscount}
        fixedPrice={fixedPrice}
        onLaborChange={setLaborDiscount}
        onMaterialChange={setMaterialDiscount}
        onFixedPriceChange={setFixedPrice}
      />

      <SkontoFieldset
        skontoActive={skontoActive}
        skontoPct={skontoPct}
        skontoDays={skontoDays}
        error={skontoError}
        onActiveChange={v => { setSkontoActive(v); setSkontoError('') }}
        onPctChange={v => { setSkontoPct(v); setSkontoError('') }}
        onDaysChange={v => { setSkontoDays(v); setSkontoError('') }}
      />

      </>)}

      <QuoteTextFields
        productDescription={productDescription}
        notes={notes}
        onProductDescriptionChange={setProductDescription}
        onNotesChange={setNotes}
        notesPlaceholder="Optionale Bemerkungen…"
        projectId={quote.project_id}
      />

      <div style={{ display: 'flex', gap: 12 }}>
        <button className="admin-btn admin-btn-primary" onClick={handleSave} disabled={saving}>
          {saving ? 'Wird gespeichert…' : 'Änderungen speichern'}
        </button>
        <button className="admin-btn admin-btn-secondary" onClick={cancel} disabled={saving}>Abbrechen</button>
      </div>
      {neu && (
        <Summenleiste vorschau={vorschau.vorschau} rechnet={vorschau.rechnet}
          onZurKalkulation={() => kalkulationRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })} />
      )}

      {pdf.pdfReview && (
        <PdfExtractionReviewModal
          data={pdf.pdfReview}
          mode="pdf"
          suppliers={master.suppliers}
          pricingRules={master.pricingRules}
          gruppenTitel={master.griesserPruefmaske}
          onCancel={pdf.cancelReview}
          onConfirm={pdf.confirmReview}
        />
      )}
    </div>
  )
}

/** Was die Kalkulation braucht: ohne Texte, Kunde und Typ — sonst rechnete jeder
 *  Tastendruck in den Bemerkungen die Vorschau neu, ohne dass sich eine Zahl ändert. */
function vorschauPayload(payload: Record<string, unknown>): Record<string, unknown> {
  const { notes: _n, product_description: _p, customer_id: _c, quote_type: _t, ...rest } = payload
  return rest
}

function fmtDraftTime(savedAt: number): string {
  return savedAt
    ? ` vom ${new Date(savedAt).toLocaleString('de-CH', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}`
    : ''
}
