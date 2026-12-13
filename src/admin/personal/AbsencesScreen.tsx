import { useCallback, useEffect, useState } from 'react'
import { getAdminAbsences, approveAbsence, rejectAbsence, createAbsenceAdmin, updateAbsenceAdmin, deleteAbsenceAdmin, Absence, AbsenzFelder, DECIDE_BLOCK_TEXT } from '../../api/admin'
import AbsenceCalendar from './AbsenceCalendar'
import { countWorkdays } from '../utils/calendarHelpers'
import { absenzDauer } from '../../shared/halberTag'
import { AdminCardList } from '../components/AdminCardList'
import { useIsMobile } from '../useIsMobile'
import { useToast } from '../components/useToast'
import { ToastHost } from '../components/ToastHost'
import { BefundListe } from '../ferienplanung/BefundListe'
import { hatHartenBefund } from '../ferienplanung/befundText'
import { UebersteuernDialog } from '../ferienplanung/UebersteuernDialog'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { absenzLabel } from '../../shared/absenzArten'
import { AbsenzDialog } from './AbsenzDialog'

function fmt(dateStr: string) {
  return new Date(dateStr).toLocaleDateString('de-CH', { day: '2-digit', month: '2-digit', year: 'numeric' })
}

function dayCount(start: string, end: string, canton: string, halfDay?: string | null) {
  return absenzDauer(countWorkdays(start, end, canton), halfDay)
}

// Statusanzeige und Aktionen teilen sich Tabelle und Karten-Ansicht — sonst
// muesste jede Aenderung an Label oder Badge-Klasse an zwei Stellen nachgezogen
// werden, und die Mobile-Variante sieht man beim Testen am Desktop nicht.
const STATUS_LABELS: Record<string, string> = {
  approved: 'Genehmigt',
  rejected: 'Abgelehnt',
}
const STATUS_BADGE: Record<string, string> = {
  approved: 'admin-badge admin-badge-approved',
  rejected: 'admin-badge admin-badge-rejected',
}

function StatusBadge({ status }: { status: string }) {
  return (
    <span className={STATUS_BADGE[status] ?? 'admin-badge admin-badge-pending'}>
      {STATUS_LABELS[status] ?? 'Pendent'}
    </span>
  )
}

function AbsenceActions({ a, acting, onApprove, onReject }: {
  a: Absence
  acting: string | null
  onApprove: (id: string) => void
  onReject: (id: string) => void
}) {
  if (a.decide_block) {
    return (
      <span style={{ fontSize: 12.5, color: 'var(--muted)' }}>
        {DECIDE_BLOCK_TEXT[a.decide_block] ?? 'Keine Freigabe möglich'}
      </span>
    )
  }
  return (
    <>
      <button
        className="admin-btn admin-btn-success admin-btn-sm"
        onClick={() => onApprove(a.id)}
        disabled={acting === a.id}
      >
        {acting === a.id ? '…' : '✓ Genehmigen'}
      </button>
      <button
        className="admin-btn admin-btn-danger admin-btn-sm"
        onClick={() => onReject(a.id)}
        disabled={acting === a.id}
      >
        {acting === a.id ? '…' : '✕ Ablehnen'}
      </button>
    </>
  )
}

// Ändern/Stornieren einer genehmigten Absenz (Paket 2) — dieselbe Sperre wie die
// Freigabe: über die eigene Absenz entscheidet jemand anderes.
function PflegeActions({ a, onAendern, onStornieren }: {
  a: Absence
  onAendern: (a: Absence) => void
  onStornieren: (a: Absence) => void
}) {
  if (a.decide_block) return null
  return (
    <>
      <button className="admin-btn admin-btn-secondary admin-btn-sm" onClick={() => onAendern(a)}>Ändern</button>
      <button className="admin-btn admin-btn-danger admin-btn-sm" onClick={() => onStornieren(a)}>Stornieren</button>
    </>
  )
}

type TabType = 'requested' | 'approved' | 'rejected' | 'calendar'

// Datum als Sprung in die Einsatzplanung (WW-58): wer Ferien freigibt, will
// sehen, wer im selben Zeitraum sonst noch weg ist. Ohne Planungs-Modul bleibt
// es reiner Text.
function DateLink({ iso, onOpen }: { iso: string; onOpen?: (iso: string) => void }) {
  if (!onOpen) return <>{fmt(iso)}</>
  return (
    <button
      type="button"
      className="admin-link-btn"
      style={{ padding: 0, background: 'none', border: 'none', color: 'var(--primary)', cursor: 'pointer', font: 'inherit', textAlign: 'left' }}
      title="In der Einsatzplanung zeigen, wer sonst abwesend ist"
      onClick={() => onOpen(iso)}
    >
      {fmt(iso)}
    </button>
  )
}

export default function AbsencesScreen({ onBadgeChange, canton = 'ZH', onOpenSchedule }: {
  onBadgeChange?: () => void
  canton?: string
  /** Sprung in die Einsatzplanung auf dieses Datum (YYYY-MM-DD). */
  onOpenSchedule?: (dateISO: string) => void
}) {
  const [absences, setAbsences] = useState<Absence[]>([])
  const [loading, setLoading] = useState(true)
  const [tab, setTab] = useState<TabType>('requested')
  const [acting, setActing] = useState<string | null>(null)
  // Ferienplanung: Freigabe trotz hartem Befund braucht eine Begründung.
  const [uebersteuern, setUebersteuern] = useState<Absence | null>(null)
  const { toast, showToast } = useToast()
  // Paket 2: erfassen (true), ändern (Absence), stornieren (Absence).
  const [dialog, setDialog] = useState<Absence | true | null>(null)
  const [storno, setStorno] = useState<Absence | null>(null)
  const [pflegeBusy, setPflegeBusy] = useState(false)

  const [calendarAbsences, setCalendarAbsences] = useState<Absence[]>([])
  const [calendarLoading, setCalendarLoading] = useState(false)
  const [calendarLoaded, setCalendarLoaded] = useState(false)
  const isMobile = useIsMobile()

  const load = useCallback(async () => {
    if (tab === 'calendar') return
    setLoading(true)
    try {
      setAbsences(await getAdminAbsences(tab))
    } finally {
      setLoading(false)
    }
  }, [tab])

  // Kalender: einmal laden, beim ersten Öffnen des Reiters.
  useEffect(() => {
    if (tab !== 'calendar' || calendarLoaded) return
    setCalendarLoading(true)
    getAdminAbsences()
      .then(data => {
        setCalendarAbsences(data.filter(a => a.status !== 'rejected'))
        setCalendarLoaded(true)
      })
      .finally(() => setCalendarLoading(false))
  }, [tab, calendarLoaded])

  // Listen-Reiter: bei jedem Wechsel (load kehrt im Kalender sofort zurück).
  useEffect(() => { load() }, [load])

  async function handleApprove(id: string, grund?: string) {
    const a = absences.find(x => x.id === id)
    if (a && grund === undefined && hatHartenBefund(a.befunde)) {
      setUebersteuern(a)
      return
    }
    setUebersteuern(null)
    setActing(id)
    try {
      await approveAbsence(id, undefined, grund)
      showToast('Absenz genehmigt', 'success')
      load()
      onBadgeChange?.()
    } catch {
      showToast('Fehler beim Genehmigen', 'error')
      load()
    } finally {
      setActing(null)
    }
  }

  async function handleReject(id: string) {
    setActing(id)
    try {
      await rejectAbsence(id)
      showToast('Absenz abgelehnt', 'success')
      load()
      onBadgeChange?.()
    } catch {
      showToast('Fehler beim Ablehnen', 'error')
      load()
    } finally {
      setActing(null)
    }
  }

  async function handleSpeichern(staffId: string | null, felder: AbsenzFelder) {
    setPflegeBusy(true)
    try {
      if (dialog && dialog !== true) await updateAbsenceAdmin(dialog.id, felder)
      else if (staffId) await createAbsenceAdmin(staffId, felder)
      showToast(dialog === true ? 'Absenz erfasst' : 'Absenz geändert', 'success')
      setDialog(null)
      setCalendarLoaded(false)
      load()
      onBadgeChange?.()
    } catch {
      showToast('Speichern fehlgeschlagen', 'error')
    } finally {
      setPflegeBusy(false)
    }
  }

  async function handleStornieren() {
    if (!storno) return
    setPflegeBusy(true)
    try {
      await deleteAbsenceAdmin(storno.id)
      showToast('Absenz storniert', 'success')
      setStorno(null)
      setCalendarLoaded(false)
      load()
      onBadgeChange?.()
    } catch {
      showToast('Stornieren fehlgeschlagen', 'error')
    } finally {
      setPflegeBusy(false)
    }
  }

  const TAB_LABELS: Record<TabType, string> = {
    requested: 'Pendent',
    approved: 'Genehmigt',
    rejected: 'Abgelehnt',
    calendar: 'Kalender',
  }

  return (
    <div className="admin-page">
      <div className="admin-page-header">
        <div>
          <div className="admin-page-title">Absenzen</div>
          <div className="admin-page-subtitle">
            {tab === 'calendar' ? 'Kalenderansicht' : `${absences.length} Einträge`}
          </div>
        </div>
        <button className="admin-btn admin-btn-primary admin-btn-sm" onClick={() => setDialog(true)}>
          + Abwesenheit erfassen
        </button>
      </div>

      {/* Tabs — flexWrap, weil vier Buttons auf 375px sonst aus dem Viewport
          laufen und die Mobile-Shell (overflow-x: hidden) sie abschneidet. */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 16 }}>
        {(['requested', 'approved', 'rejected', 'calendar'] as const).map(t => (
          <button
            key={t}
            className={`admin-btn ${tab === t ? 'admin-btn-primary' : 'admin-btn-secondary'} admin-btn-sm`}
            onClick={() => setTab(t)}
          >
            {TAB_LABELS[t]}
          </button>
        ))}
      </div>

      {tab === 'calendar' ? (
        <AbsenceCalendar absences={calendarAbsences} loading={calendarLoading} canton={canton} />
      ) : (
        <div className="admin-table-wrap">
          {loading ? (
            <div className="admin-loading"><div className="admin-spinner" /> Laden…</div>
          ) : isMobile ? (
            <AdminCardList
              items={absences}
              keyFor={a => a.id}
              empty="Keine Absenzen gefunden."
              renderCard={a => (
                <>
                  <div className="admin-card-head">
                    <span className="admin-card-title">{a.staff_name}</span>
                    <StatusBadge status={a.status} />
                  </div>
                  <BefundListe befunde={a.befunde} />
                  <div className="admin-card-meta">{absenzLabel(a.absence_type)}</div>
                  <div className="admin-card-meta">
                    <DateLink iso={a.start_date} onOpen={onOpenSchedule} /> – <DateLink iso={a.end_date} onOpen={onOpenSchedule} /> · {dayCount(a.start_date, a.end_date, canton, a.half_day)}
                  </div>
                  {tab === 'requested' && (
                    <div className="admin-card-actions">
                      <AbsenceActions a={a} acting={acting} onApprove={handleApprove} onReject={handleReject} />
                    </div>
                  )}
                  {tab === 'approved' && (
                    <div className="admin-card-actions">
                      <PflegeActions a={a} onAendern={setDialog} onStornieren={setStorno} />
                    </div>
                  )}
                </>
              )}
            />
          ) : (
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Mitarbeiter</th>
                  <th>Typ</th>
                  <th>Von</th>
                  <th>Bis</th>
                  <th>Dauer</th>
                  <th>Status</th>
                  {tab !== 'rejected' && <th>Aktionen</th>}
                </tr>
              </thead>
              <tbody>
                {absences.length === 0 ? (
                  <tr><td colSpan={7} className="admin-table-empty">Keine Absenzen gefunden.</td></tr>
                ) : absences.map(a => (
                  <tr key={a.id}>
                    <td><strong>{a.staff_name}</strong><BefundListe befunde={a.befunde} /></td>
                    <td>{absenzLabel(a.absence_type)}{a.anteil_prozent ? ` (${a.anteil_prozent} %)` : ''}{a.beleg_vorhanden ? ' · Beleg ✓' : ''}</td>
                    <td><DateLink iso={a.start_date} onOpen={onOpenSchedule} /></td>
                    <td><DateLink iso={a.end_date} onOpen={onOpenSchedule} /></td>
                    <td style={{ color: 'var(--muted)' }}>{dayCount(a.start_date, a.end_date, canton, a.half_day)}</td>
                    <td><StatusBadge status={a.status} /></td>
                    {tab !== 'rejected' && (
                      <td>
                        <div style={{ display: 'flex', gap: 6 }}>
                          {tab === 'requested'
                            ? <AbsenceActions a={a} acting={acting} onApprove={handleApprove} onReject={handleReject} />
                            : <PflegeActions a={a} onAendern={setDialog} onStornieren={setStorno} />}
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {uebersteuern && (
        <UebersteuernDialog name={uebersteuern.staff_name} befunde={uebersteuern.befunde ?? []}
          onAbbrechen={() => setUebersteuern(null)}
          onBestaetigen={grund => void handleApprove(uebersteuern.id, grund)} />
      )}
      {dialog && (
        <AbsenzDialog absenz={dialog === true ? undefined : dialog} busy={pflegeBusy}
          onSpeichern={(id, f) => void handleSpeichern(id, f)} onAbbrechen={() => setDialog(null)} />
      )}
      {storno && (
        <ConfirmDialog title="Absenz stornieren"
          message={`${storno.staff_name}: ${absenzLabel(storno.absence_type)} ${fmt(storno.start_date)} – ${fmt(storno.end_date)} wird gelöscht.`}
          confirmLabel="Stornieren" variant="danger" busy={pflegeBusy}
          onConfirm={() => void handleStornieren()} onCancel={() => setStorno(null)} />
      )}
      <ToastHost toast={toast} />
    </div>
  )
}
