import { useState } from 'react'
import { apiUrl } from '../../../api/client'
import { fmtCHF, fmtDate, todayISO } from '../../utils/format'
import { QUOTE_STATUS_LABELS, QUOTE_STATUS_BADGE } from '../../constants/statuses'
import { ActionRow } from '../../components/ActionRow'
import { ConfirmDialog } from '../../components/ConfirmDialog'
import { FileSections } from './FileSection'
import { QuoteLinkSperre } from './QuoteLinkSperre'
import { QUOTE_DOC_SECTIONS } from './fileSections'
import { groupByParent } from './types'
import type { ProjectFile, ProjectFileCategory, ProjectInvoice, ProjectQuote } from './types'

interface QuotesTabProps {
  quotes: ProjectQuote[]
  invoices: ProjectInvoice[]
  regeneratingQuoteId: number | null
  hasLocalDraft: boolean
  // Feature offerte_dank_mail: steuert den „Dankeschön senden"-Knopf bei
  // angenommenen Offerten (Per-Knopfdruck-Modus bzw. Auto-Versand-Fallback).
  dankEnabled: boolean
  // Feature offerte_absage_mail: steuert den „Absage senden"-Knopf bei abgelehnten
  // Offerten (Per-Knopfdruck-Modus bzw. Auto-Versand-Fallback).
  absageEnabled: boolean
  sendingRejectionId: number | null
  onShowCreateForm: () => void
  onResumeDraft: () => void
  onUpdateStatus: (quoteId: number, status: string) => void
  onRegenerate: (quoteId: number) => void
  onSend: (quote: ProjectQuote) => void
  // Öffnet den Danke-Mail-Dialog (Empfänger-Abfrage) — der Versand selbst
  // passiert im Dialog, deshalb die ganze Offerte statt nur der ID.
  onSendThankyou: (quote: ProjectQuote) => void
  onSendOrderConfirmation: (quote: ProjectQuote) => void
  onSendRejection: (quoteId: number) => void
  // Postversand: Offerte ohne E-Mail als versendet erfassen. Liefert false, wenn
  // das Backend ablehnt — der Dialog bleibt dann offen und zeigt die Meldung.
  onMarkSentByPost: (quoteId: number, sentDate: string) => Promise<boolean>
  onEdit: (quoteId: number) => void
  onLinksGesperrt?: () => void
  // „Weitere Offerte" (mehrere Varianten pro Projekt) — Standard-Fähigkeit, kein Flag.
  addingVariantId?: number | null
  onAddVariant?: (quoteId: number, kind: 'variante' | 'mehrfach') => void
  // Optional: Datei-Sektion für hochgeladene Offerten (Papier, Fremdsystem).
  // Nur gezeigt, wenn die Upload-Props gesetzt sind — gleiche Handler wie der
  // Dokumente-Tab, die Sektion bestimmt die Kategorie ('offerte') implizit.
  files?: ProjectFile[]
  uploading?: boolean
  uploadingCategory?: ProjectFileCategory | null
  onUploadFile?: (category: ProjectFileCategory, files: File[]) => void
  onDeleteFile?: (fileId: string) => void
  onRenameFile?: (fileId: string, filename: string) => Promise<void>
}

export function QuotesTab({
  quotes, invoices, regeneratingQuoteId, hasLocalDraft, dankEnabled,
  absageEnabled, sendingRejectionId,
  onShowCreateForm, onResumeDraft, onUpdateStatus, onRegenerate, onSend, onSendThankyou, onSendOrderConfirmation,
  onSendRejection, onMarkSentByPost, onEdit, onLinksGesperrt, addingVariantId, onAddVariant,
  files, uploading, uploadingCategory, onUploadFile, onDeleteFile, onRenameFile,
}: QuotesTabProps) {
  // Postversand: dieselbe Bestätigung wie in der Offertenübersicht (Datum nachtragbar).
  const [postalQuote, setPostalQuote] = useState<ProjectQuote | null>(null)
  const [postalDate, setPostalDate] = useState('')
  const [markingPostal, setMarkingPostal] = useState(false)
  // Solange eine Kopie mit neuer Nummer läuft, sind ALLE Kopier-Knöpfe gesperrt, nicht nur
  // der angeklickte: zwei gleichzeitige Anlagen bekamen dieselbe Offertennummer (Varianten
  // kurz nacheinander «Neue Version», Vorfall 09.12.2026, services/beleg_ablage.py).
  const kopieLaeuft = regeneratingQuoteId != null || addingVariantId != null
  // Ältere Version zurückholen: dieselbe «Neue Version» des Backends, nur mit einer
  // älteren Zeile als Vorlage (regenerate kopiert genau die übergebene Offerte).
  const [restoreQuote, setRestoreQuote] = useState<{ quote: ProjectQuote; latest: ProjectQuote; nextVersion: number } | null>(null)

  function openPostal(q: ProjectQuote) {
    setPostalDate(todayISO())
    setPostalQuote(q)
  }

  async function handlePostalConfirm() {
    if (!postalQuote || !postalDate) return
    setMarkingPostal(true)
    const ok = await onMarkSentByPost(postalQuote.id, postalDate)
    setMarkingPostal(false)
    // Nur bei Erfolg schliessen — sonst wäre die Meldung des Backends (409 «kein
    // Dokument», 400 «Datum») weg, bevor sie jemand liest.
    if (ok) setPostalQuote(null)
  }

  // Workaround-Hinweis: solange die Mitarbeiter-PWA noch nicht ausgerollt ist,
  // werden Rechnungen direkt aus der Offerte erstellt. Eine solche Rechnung
  // markiert die zugehörige Offertengruppe mit einem Badge.
  const hasWorkaroundInvoice = invoices.some(i => i.created_without_report)

  // Anzahl Varianten (= Ketten) und Art je Variantengruppe — nur für die Label-Anzeige
  // im Gruppenkopf (Option A/B bzw. Offerte 1/2). Die Art beim Anlegen bestimmt der
  // geklickte Button (+ Variante / + Weitere Offerte), nicht mehr ein Dialog.
  const groupInfo = new Map<string, { chains: Set<number | string>; kind: string }>()
  for (const q of quotes) {
    const gid = q.variant_group_id ?? `chain-${q.parent_id ?? q.id}`
    if (!groupInfo.has(gid)) groupInfo.set(gid, { chains: new Set(), kind: q.variant_group_kind ?? 'variante' })
    groupInfo.get(gid)!.chains.add(q.parent_id ?? q.id)
  }
  const groupSize = (q: ProjectQuote) => groupInfo.get(q.variant_group_id ?? `chain-${q.parent_id ?? q.id}`)?.chains.size ?? 1
  const groupKind = (q: ProjectQuote): 'variante' | 'mehrfach' =>
    (groupInfo.get(q.variant_group_id ?? `chain-${q.parent_id ?? q.id}`)?.kind === 'mehrfach' ? 'mehrfach' : 'variante')

  // Ketten je Slot (Gruppe + Rang): teilen sich mehrere Ketten einen Rang, sind das
  // Untervarianten eines Slots ("Offerte 3 · Option A/B", die zuerst erstellte = A).
  const slotChains = new Map<string, (number | string)[]>()
  for (const q of quotes) {
    const gid = q.variant_group_id ?? `chain-${q.parent_id ?? q.id}`
    const key = `${gid}:${q.variant_rank ?? 1}`
    const root = q.parent_id ?? q.id
    const arr = slotChains.get(key) ?? []
    if (!arr.includes(root)) slotChains.set(key, [...arr, root].sort((a, b) => Number(a) - Number(b)))
  }

  function labelFor(q: ProjectQuote): string {
    const rank = q.variant_rank ?? 1
    if (groupKind(q) === 'variante') {
      return rank >= 1 && rank <= 26 ? `Option ${String.fromCharCode(64 + rank)}` : `Option ${rank}`
    }
    const gid = q.variant_group_id ?? `chain-${q.parent_id ?? q.id}`
    const chains = slotChains.get(`${gid}:${rank}`) ?? []
    const base = `Offerte ${rank}`
    if (chains.length > 1) {
      const idx = chains.indexOf(q.parent_id ?? q.id)
      const letter = idx >= 0 && idx < 26 ? String.fromCharCode(65 + idx) : String(idx + 1)
      return `${base} · Option ${letter}`
    }
    return base
  }

  // Gerüst wie Rechnungen/Rapporte: .proj-doc-* in admin.css, Handy-Umbau in mobile.css.
  return (
    <div className="admin-table-wrap proj-doc-tab">
      <div className="proj-doc-head">
        <div className="admin-section-title" style={{ margin: 0 }}>Offerten</div>
        <div className="proj-doc-head-actions">
          {/* Nur sichtbar, wenn ein lokal gespeicherter, noch nicht abgeschickter
              Entwurf für dieses Projekt existiert (versehentlich geschlossen). */}
          {hasLocalDraft && (
            <button
              type="button"
              className="admin-btn admin-btn-sm admin-btn-secondary"
              onClick={onResumeDraft}
              title="Eine begonnene, noch nicht erstellte Offerte fortsetzen"
            >
              ● Entwurf fortsetzen
            </button>
          )}
          <button
            type="button"
            className="admin-btn admin-btn-sm admin-btn-primary"
            onClick={onShowCreateForm}
          >
            + Neue Offerte
          </button>
        </div>
      </div>
      {quotes.length === 0 ? (
        <div style={{ color: 'var(--muted)', fontSize: 13 }}>Noch keine Offerten.</div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {groupByParent(quotes).map((group, groupIdx) => {
            const latest = group[0]
            const showWorkaroundBadge = hasWorkaroundInvoice && groupIdx === 0
            return (
              <div key={latest.parent_id ?? latest.id} style={{ border: '1px solid var(--border)', borderRadius: 'var(--radius-sm)', padding: 12, background: 'var(--surface-2)' }}>
                {groupSize(latest) > 1 && (
                  <div style={{ marginBottom: 8, display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span className="admin-badge admin-badge-approved" style={{ fontSize: 11 }}>{labelFor(latest)}</span>
                    <span style={{ fontSize: 11, color: 'var(--muted)' }}>
                      {groupKind(latest) === 'mehrfach' ? 'zusätzliche Offerte (mehrere annehmbar)' : 'Variante (Kunde wählt eine)'}
                    </span>
                  </div>
                )}
                {showWorkaroundBadge && (
                  <div style={{ marginBottom: 8, fontSize: 12 }}>
                    <span className="admin-badge admin-badge-pending" title="Rechnung wurde direkt aus dieser Offerte erstellt, weil noch kein vom Kunden unterschriebener Arbeitsrapport vorliegt.">
                      ⚠ Rechnung ohne Rapport erstellt
                    </span>
                  </div>
                )}
                {group.map((q, idx) => {
                  // Nur der aktuellste Entwurf ist direkt bearbeitbar — ein Klick auf
                  // die Zeile öffnet die Maske. Klicks auf Buttons/Links (PDF, Senden …)
                  // sollen NICHT ins Bearbeiten springen.
                  const editable = idx === 0 && q.status === 'entwurf'
                  return (
                  <ActionRow
                    key={q.id}
                    onClick={editable ? (e) => { if (!(e.target as HTMLElement).closest('button, a')) onEdit(q.id) } : undefined}
                    title={editable ? 'Klicken zum Bearbeiten (z.B. Vertipper korrigieren)' : undefined}
                    className="proj-doc-row proj-doc-row--grid"
                    style={{ borderTop: idx > 0 ? '1px dashed var(--border)' : 'none', cursor: editable ? 'pointer' : 'default' }}
                  >
                    <span className="proj-doc-version" style={{ color: idx === 0 ? 'var(--primary)' : 'var(--muted)' }}>V{q.version}</span>
                    <span className="proj-doc-number">{q.quote_number}</span>
                    <span className={`admin-badge proj-doc-status ${QUOTE_STATUS_BADGE[q.status] || 'admin-badge-draft'}`}>{QUOTE_STATUS_LABELS[q.status] || q.status}</span>
                    <span className="proj-doc-date">{fmtDate(q.created_at)}</span>
                    {editable && <span className="proj-doc-meta" style={{ fontSize: 12 }} title="Klicken zum Bearbeiten">✎ bearbeiten</span>}
                    {dankEnabled && q.thankyou_sent_at && (
                      <span className="proj-doc-meta" title="Danke-Mail an den Kunden wurde versendet">
                        ✓ Danke-Mail {fmtDate(q.thankyou_sent_at)}
                      </span>
                    )}
                    {absageEnabled && q.rejection_mail_sent_at && (
                      <span className="proj-doc-meta" title="Absage-Mail an den Kunden wurde versendet">
                        ✓ Absage-Mail {fmtDate(q.rejection_mail_sent_at)}
                      </span>
                    )}
                    {/* Ohne Feature-Bedingung — die Auftragsbestätigung steht jedem Mandanten offen. */}
                    {q.order_confirmation_sent_at && (
                      <span className="proj-doc-meta" title="Auftragsbestätigung an den Kunden wurde versendet">
                        ✓ Auftragsbestätigung {fmtDate(q.order_confirmation_sent_at)}
                      </span>
                    )}
                    {/* Summe + Aktionen als ein rechtsbündiger Block, der bei knappem
                        Platz (Kommentar-Seitenleiste) als Einheit umbricht – statt die
                        Summe vom Button-Cluster zu trennen. Am Handy löst er sich auf:
                        Summe neben das Datum, Knöpfe in eine eigene Zeile. */}
                    <div className="proj-doc-tail">
                      <span className="proj-doc-amount">{fmtCHF(q.total_amount)}</span>
                      <div className="proj-doc-actions">
                        {q.storage_path && (
                          <a href={apiUrl(`/pwa/admin/quotes/${q.id}/pdf`)} target="_blank" rel="noreferrer" className="admin-btn admin-btn-secondary admin-btn-sm">PDF</a>
                        )}
                        {q.xlsx_storage_path && (
                          <a href={apiUrl(`/pwa/admin/quotes/${q.id}/xlsx`)} target="_blank" rel="noreferrer" className="admin-btn admin-btn-secondary admin-btn-sm">XLSX</a>
                        )}
                        {idx === 0 && (
                          <>
                            {['entwurf', 'gesendet'].includes(q.status) && (
                              <button
                                className="admin-btn admin-btn-primary admin-btn-sm"
                                onClick={() => onSend(q)}
                              >
                                {q.status === 'gesendet' ? 'Erneut senden' : 'Senden'}
                              </button>
                            )}
                            {/* Postversand — wie bei der Rechnung: nur solange die Offerte
                                den Betrieb noch nicht verlassen hat, und nur mit
                                vorliegendem Dokument. Genau die zwei Guards des Endpunkts;
                                ohne sie wäre der Knopf sichtbar, aber jeder Klick ein 409. */}
                            {q.status === 'entwurf' && (q.storage_path || q.xlsx_storage_path) && (
                              <button
                                className="admin-btn admin-btn-secondary admin-btn-sm"
                                onClick={() => openPostal(q)}
                                title="Ohne E-Mail als versendet erfassen (Post, persönlich übergeben)"
                              >
                                Per Post versendet
                              </button>
                            )}
                            {/* Auch bei 'gesendet': nach dem Versand will man den Ausgang
                                festhalten — genau dann meldet sich der Kunde ja. Vorher war
                                nur 'entwurf' erlaubt, was den Normalfall aussperrte. */}
                            {['entwurf', 'gesendet'].includes(q.status) && (
                              <>
                                <button
                                  className="admin-btn admin-btn-success admin-btn-sm"
                                  onClick={() => onUpdateStatus(q.id, 'akzeptiert')}
                                  title="Kunde hat die Offerte angenommen"
                                >
                                  Akzeptiert
                                </button>
                                <button
                                  className="admin-btn admin-btn-danger admin-btn-sm"
                                  onClick={() => onUpdateStatus(q.id, 'abgelehnt')}
                                  title="Kunde hat die Offerte abgelehnt"
                                >
                                  Abgelehnt
                                </button>
                              </>
                            )}
                            {dankEnabled && q.status === 'akzeptiert' && !q.thankyou_sent_at && (
                              <button
                                className="admin-btn admin-btn-secondary admin-btn-sm"
                                onClick={() => onSendThankyou(q)}
                                title="Dankesmail an den Kunden senden"
                              >
                                Dankeschön senden
                              </button>
                            )}
                            {/* Kein Feature-Flag, Knopf bleibt nach dem Versand stehen:
                                siehe quotes/QuoteListParts.tsx */}
                            {q.status === 'akzeptiert' && (
                              <button
                                className="admin-btn admin-btn-secondary admin-btn-sm"
                                onClick={() => onSendOrderConfirmation(q)}
                                title={q.order_confirmation_sent_at
                                  ? 'Auftragsbestätigung erneut an den Kunden senden'
                                  : 'Auftragsbestätigung an den Kunden senden'}
                              >
                                {q.order_confirmation_sent_at ? 'AB erneut senden' : 'Auftragsbestätigung'}
                              </button>
                            )}
                            {absageEnabled && q.status === 'abgelehnt' && !q.rejection_mail_sent_at && (
                              <button
                                className="admin-btn admin-btn-secondary admin-btn-sm"
                                disabled={sendingRejectionId === q.id}
                                onClick={() => onSendRejection(q.id)}
                                title="Absage-Mail an den Kunden senden"
                              >
                                {sendingRejectionId === q.id ? '…' : 'Absage senden'}
                              </button>
                            )}
                            <QuoteLinkSperre versionen={group} onGesperrt={onLinksGesperrt} />
                            <button
                              className="admin-btn admin-btn-secondary admin-btn-sm"
                              disabled={kopieLaeuft}
                              onClick={() => onRegenerate(q.id)}
                              title="Neue Offerten-Nummer mit gleichen Positionen — Kunde und Objekt werden vom aktuellen Projektstand übernommen"
                            >
                              {regeneratingQuoteId === q.id ? '…' : 'Neue Version'}
                            </button>
                            {onAddVariant && (
                              <>
                                <button
                                  className="admin-btn admin-btn-secondary admin-btn-sm"
                                  disabled={kopieLaeuft}
                                  onClick={() => onAddVariant(q.id, 'variante')}
                                  title="Kopiert diese Offerte als Variante — der Kunde wählt in einem Mail GENAU EINE (Option A/B/C)"
                                >
                                  {addingVariantId === q.id ? '…' : '+ Variante'}
                                </button>
                                <button
                                  className="admin-btn admin-btn-secondary admin-btn-sm"
                                  disabled={kopieLaeuft}
                                  onClick={() => onAddVariant(q.id, 'mehrfach')}
                                  title="Eine eigenständige zusätzliche Offerte — der Kunde kann sie zusätzlich annehmen (Offerte 1/2)"
                                >
                                  {addingVariantId === q.id ? '…' : '+ Weitere Offerte'}
                                </button>
                              </>
                            )}
                          </>
                        )}
                        {idx > 0 && (
                          <button
                            className="admin-btn admin-btn-secondary admin-btn-sm"
                            disabled={kopieLaeuft}
                            onClick={() => setRestoreQuote({ quote: q, latest, nextVersion: latest.version + 1 })}
                            title="Diese ältere Version als neue Version übernehmen (gleiche Positionen und Preise)"
                          >
                            {regeneratingQuoteId === q.id ? '…' : 'Wiederherstellen'}
                          </button>
                        )}
                      </div>
                    </div>
                  </ActionRow>
                  )
                })}
              </div>
            )
          })}
        </div>
      )}

      {/* Dokumente rund um die Offerte, die keine Offerten-Zeile haben: hochgeladene
          Fremd-/Papier-Offerten und die versendeten Auftragsbestätigungen (das PDF
          legt der Versand-Knopf selbst ab). Bewusst hier statt im Dokumente-Tab —
          und bewusst als Datei-Kategorien statt als eigener Reiter. */}
      {/* Dialog: Postversand — Wortlaut wie in der Offertenübersicht */}
      {postalQuote && (
        <ConfirmDialog
          title="Als per Post versendet markieren?"
          message={
            <>
              {postalQuote.quote_number} · {fmtCHF(postalQuote.total_amount)}<br />
              Es wird keine E-Mail verschickt. Die Offerte gilt danach als gesendet —
              Erinnerung und die Kennzeichnung «Kein Feedback» zählen ab dem Versanddatum.
            </>
          }
          confirmLabel="Als versendet markieren"
          busyLabel="Wird markiert…"
          busy={markingPostal}
          confirmDisabled={!postalDate}
          maxWidth={440}
          onCancel={() => { if (!markingPostal) setPostalQuote(null) }}
          onConfirm={() => void handlePostalConfirm()}
        >
          <div style={{ margin: '12px 0' }}>
            <label className="admin-form-label" htmlFor="proj-quote-postal-sent-date">Versanddatum</label>
            <input
              id="proj-quote-postal-sent-date"
              className="admin-form-input"
              type="date"
              value={postalDate}
              max={todayISO()}
              onChange={e => setPostalDate(e.target.value)}
            />
          </div>
        </ConfirmDialog>
      )}

      {restoreQuote && (
        <ConfirmDialog
          title={`V${restoreQuote.quote.version} wiederherstellen?`}
          message={
            <>
              {restoreQuote.quote.quote_number} · {fmtCHF(restoreQuote.quote.total_amount)}<br />
              Die Positionen und Preise dieser Version werden als neue Version
              V{restoreQuote.nextVersion} übernommen (Entwurf, neue Offertennummer).
              Kunde und Objekt kommen vom aktuellen Projektstand.
            </>
          }
          warning={['entwurf', 'gesendet'].includes(restoreQuote.latest.status)
            ? `Die aktuelle V${restoreQuote.latest.version} (${restoreQuote.latest.quote_number}) wird dabei archiviert.`
            : undefined}
          confirmLabel="Wiederherstellen"
          maxWidth={440}
          onCancel={() => setRestoreQuote(null)}
          onConfirm={() => { onRegenerate(restoreQuote.quote.id); setRestoreQuote(null) }}
        />
      )}

      {onUploadFile && onDeleteFile && onRenameFile && (
        <div style={{ marginTop: 24 }}>
          <FileSections
            files={files ?? []}
            sections={QUOTE_DOC_SECTIONS}
            uploading={!!uploading}
            uploadingCategory={uploadingCategory ?? null}
            onUpload={onUploadFile}
            onDelete={onDeleteFile}
            onRename={onRenameFile}
          />
        </div>
      )}
    </div>
  )
}
