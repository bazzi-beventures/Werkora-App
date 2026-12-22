import { useCallback, useState, useEffect } from 'react'
import { fetchMyAbsences, createAbsenceRequest, withdrawAbsence, fetchVacationEntitlement, UserAbsence, AbsenceCreatePayload, VacationEntitlement } from '../api/chat'
import { ABSENZ_ARTEN, OHNE_BEMERKUNG, absenzLabel } from '../shared/absenzArten'
import { ApiError } from '../api/client'
import { countWorkdays } from '../admin/utils/calendarHelpers'
import { absenzDauer, halberTagFuer } from '../shared/halberTag'
import { HalberTagWahl } from '../shared/HalberTagWahl'
import { FerienVorpruefung } from './ferien/FerienVorpruefung'
import { fmtTag, todayISO } from '../admin/utils/format'
import './absenzen.css'

interface Props {
  logoUrl?: string
  canton?: string
  /** Modul `ferienplanung`: Vorprüfung und gesperrte Zeiten im Antrag (Spec §7.2). */
  ferienplanung?: boolean
  onBack: () => void
  onNavHome: () => void
  onNavProfile: () => void
  onLoggedOut: () => void
}

const STATUS_LABELS: Record<string, string> = {
  requested: 'Pendent',
  approved: 'Genehmigt',
  rejected: 'Abgelehnt',
}

function dayCount(start: string, end: string, canton: string, halfDay?: string | null): string {
  return absenzDauer(countWorkdays(start, end, canton), halfDay)
}

export default function AbsenzenScreen({ logoUrl, canton = 'ZH', ferienplanung = false, onBack, onNavHome, onNavProfile, onLoggedOut }: Props) {
  const [absences, setAbsences] = useState<UserAbsence[]>([])
  const [entitlement, setEntitlement] = useState<VacationEntitlement | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState<AbsenceCreatePayload>({
    absence_type: 'vacation',
    date_start: todayISO(),
    date_end: todayISO(),
    comment: '',
  })
  const [submitting, setSubmitting] = useState(false)
  // Harter Befund der Ferienplanung (Vorprüfung): Absenden gesperrt statt abgelehnt.
  const [gesperrt, setGesperrt] = useState(false)
  const [msg, setMsg] = useState<{ text: string; isError: boolean } | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [abs, ent] = await Promise.allSettled([fetchMyAbsences(), fetchVacationEntitlement()])
      if (abs.status === 'fulfilled') setAbsences(abs.value)
      else {
        const err = abs.reason
        if (err instanceof ApiError && err.status === 401) { onLoggedOut(); return }
        setError('Fehler beim Laden der Absenzen.')
      }
      if (ent.status === 'fulfilled') setEntitlement(ent.value)
    } finally {
      setLoading(false)
    }
  }, [onLoggedOut])

  useEffect(() => { load() }, [load])

  // Eigenen offenen Antrag zurückziehen (Paket 2); genehmigte storniert das Büro.
  const [zurueck, setZurueck] = useState<string | null>(null)
  async function handleZurueckziehen(id: string) {
    setZurueck(id)
    setMsg(null)
    try {
      await withdrawAbsence(id)
      setMsg({ text: 'Antrag zurückgezogen.', isError: false })
      load()
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) { onLoggedOut(); return }
      setMsg({ text: err instanceof ApiError && err.status === 409
        ? 'Schon entschieden — bitte beim Büro melden.'
        : 'Zurückziehen fehlgeschlagen.', isError: true })
      load()
    } finally {
      setZurueck(null)
    }
  }

  async function handleSubmit() {
    if (!form.date_start || !form.date_end) return
    if (form.date_end < form.date_start) {
      setMsg({ text: 'Enddatum muss nach dem Startdatum liegen.', isError: true })
      return
    }
    setSubmitting(true)
    setMsg(null)
    try {
      // Halber Tag nur bei eintägiger Absenz — wer danach «Bis» verschoben hat,
      // schickt einen ganzen Zeitraum (WW-93).
      await createAbsenceRequest({ ...form, half_day: halberTagFuer(form.date_start, form.date_end, form.half_day) })
      setMsg({ text: `${absenzLabel(form.absence_type)} wurde eingereicht.`, isError: false })
      setShowForm(false)
      setForm({ absence_type: 'vacation', date_start: todayISO(), date_end: todayISO(), comment: '' })
      load()
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) { onLoggedOut(); return }
      setMsg({ text: 'Fehler beim Einreichen. Bitte erneut versuchen.', isError: true })
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="app-screen">
      {/* Header */}
      <div className="inner-header">
        <div className="back-btn" onClick={onBack}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M19 12H5M12 19l-7-7 7-7"/>
          </svg>
        </div>
        <div className="inner-title">Absenzen</div>
        {logoUrl && <img src={logoUrl} alt="Logo" className="header-logo" />}
      </div>

      {/* Rückmeldung: über dem Rollbereich, damit sie auch nach «Einreichen» am
          unteren Ende des Formulars sichtbar ist. */}
      {msg && (
        <div className={`action-result${msg.isError ? ' action-result-error' : ''}`}>
          {msg.text}
        </div>
      )}

      <div className="absenzen-scroll">
        {/* Banner */}
        <div className="context-banner context-banner-green">
          <div className="banner-tag banner-tag-green">Absenzen</div>
          <div className="banner-text">Ferien, Krankheit und andere Abwesenheiten verwalten.</div>
        </div>

        {/* Ferienanspruch */}
        {entitlement && (
          <div className="menu-list" style={{ marginTop: 8 }}>
            <div className="menu-item" style={{ pointerEvents: 'none', alignItems: 'flex-start' }}>
              <div className="menu-icon menu-icon-green">
                <svg viewBox="0 0 24 24" fill="none" stroke="#22c55e" strokeWidth="1.8">
                  <rect x="3" y="4" width="18" height="18" rx="2" ry="2"/>
                  <line x1="16" y1="2" x2="16" y2="6"/>
                  <line x1="8" y1="2" x2="8" y2="6"/>
                  <line x1="3" y1="10" x2="21" y2="10"/>
                </svg>
              </div>
              <div className="menu-text" style={{ width: '100%' }}>
                <div className="menu-label">Ferienanspruch {new Date().getFullYear()}</div>
                <div style={{ display: 'flex', gap: 12, marginTop: 6, fontSize: 13, flexWrap: 'wrap' }}>
                  <div>
                    <div style={{ color: 'var(--muted)', fontSize: 11 }}>Rest</div>
                    <div style={{ fontWeight: 700, color: entitlement.remaining < 0 ? 'var(--accent-red)' : 'var(--accent-green)' }}>
                      {entitlement.remaining} d
                    </div>
                  </div>
                  <div>
                    <div style={{ color: 'var(--muted)', fontSize: 11 }}>Anspruch</div>
                    <div style={{ fontWeight: 700 }}>{entitlement.entitlement} d</div>
                  </div>
                  {(entitlement.uebertrag ?? 0) + (entitlement.korrektur ?? 0) !== 0 && (
                    <div>
                      <div style={{ color: 'var(--muted)', fontSize: 11 }}>Übertrag</div>
                      <div style={{ fontWeight: 700 }}>{(entitlement.uebertrag ?? 0) + (entitlement.korrektur ?? 0)} d</div>
                    </div>
                  )}
                  <div>
                    <div style={{ color: 'var(--muted)', fontSize: 11 }}>Bezogen</div>
                    <div style={{ fontWeight: 700 }}>{entitlement.taken} d</div>
                  </div>
                  <div>
                    <div style={{ color: 'var(--muted)', fontSize: 11 }}>Geplant</div>
                    <div style={{ fontWeight: 700 }}>{entitlement.planned} d</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Neuer Antrag */}
        <div className="menu-list">
          <div
            className="menu-item"
            onClick={() => { setShowForm(v => !v); setMsg(null) }}
          >
            <div className="menu-icon menu-icon-green">
              <svg viewBox="0 0 24 24" fill="none" stroke="#22c55e" strokeWidth="1.8">
                <circle cx="12" cy="12" r="10"/>
                <line x1="12" y1="8" x2="12" y2="16"/>
                <line x1="8" y1="12" x2="16" y2="12"/>
              </svg>
            </div>
            <div className="menu-text">
              <div className="menu-label">Abwesenheit beantragen</div>
              <div className="menu-sub">Ferien, Krankheit oder Sonstiges melden</div>
            </div>
            <div className="menu-chevron">{showForm ? '∨' : '›'}</div>
          </div>

          {showForm && (
            <div className="correction-form">
              <div className="corr-row">
                <label className="corr-label">Typ</label>
                <select
                  className="corr-input"
                  value={form.absence_type}
                  onChange={e => {
                    const absence_type = e.target.value as AbsenceCreatePayload['absence_type']
                    // Beim Wechsel auf «Krankheit» fällt eine schon getippte Bemerkung
                    // weg, statt unsichtbar mitzureisen: das Feld verschwindet gleich
                    // darunter, und was man nicht mehr sieht, soll auch nicht abgeschickt
                    // werden.
                    setForm(f => ({ ...f, absence_type, comment: OHNE_BEMERKUNG.has(absence_type) ? '' : f.comment }))
                  }}
                >
                  {ABSENZ_ARTEN.map(a => <option key={a.value} value={a.value}>{a.label}</option>)}
                </select>
              </div>
              <div className="corr-row">
                <label className="corr-label">Von</label>
                <input
                  className="corr-input"
                  type="date"
                  value={form.date_start}
                  onChange={e => setForm(f => ({ ...f, date_start: e.target.value }))}
                />
              </div>
              <div className="corr-row">
                <label className="corr-label">Bis</label>
                <input
                  className="corr-input"
                  type="date"
                  value={form.date_end}
                  onChange={e => setForm(f => ({ ...f, date_end: e.target.value }))}
                />
              </div>
              {form.date_start && form.date_start === form.date_end && (
                <div className="corr-row">
                  <label className="corr-label" htmlFor="absenz-halber-tag">Dauer</label>
                  <HalberTagWahl id="absenz-halber-tag" className="corr-input" value={form.half_day}
                                 onChange={half_day => setForm(f => ({ ...f, half_day }))} />
                </div>
              )}
              {ferienplanung && showForm && (
                <FerienVorpruefung absenceType={form.absence_type} dateStart={form.date_start} dateEnd={form.date_end}
                  halfDay={halberTagFuer(form.date_start, form.date_end, form.half_day)} onSperre={setGesperrt} />
              )}
              {/*
                Bei einer Krankmeldung gibt es kein Freitextfeld. Warum jemand krank ist,
                ist ein besonders schützenswertes Gesundheitsdatum (DSG Art. 5 lit. c) —
                und für Lohnfortzahlung, Disposition und Arbeitszeitaufzeichnung braucht
                es nur die Tage. Ein «Optional»-Feld wäre keine freie Entscheidung des
                Monteurs, sondern eine Einladung: wer es sieht, schreibt hin, was ihm fehlt.
                Der Hinweis steht bewusst da, statt das Feld nur stillschweigend
                wegzulassen — die Zusage soll man lesen können.
              */}
              {OHNE_BEMERKUNG.has(form.absence_type) ? (
                <div className="corr-row">
                  <label className="corr-label">Grund</label>
                  <div className="corr-input" style={{ border: 'none', color: 'var(--muted)', fontSize: 13, lineHeight: 1.4, padding: '4px 0' }}>
                    Wir fragen nicht, warum du krank bist oder was passiert ist — melde nur die Tage.
                  </div>
                </div>
              ) : (
                <div className="corr-row">
                  <label className="corr-label">Bemerkung</label>
                  <input
                    className="corr-input"
                    type="text"
                    placeholder="Optional"
                    value={form.comment}
                    onChange={e => setForm(f => ({ ...f, comment: e.target.value }))}
                  />
                </div>
              )}
              <div className="corr-actions">
                <button
                  className="corr-btn corr-btn-cancel"
                  onClick={() => setShowForm(false)}
                  disabled={submitting}
                >
                  Abbrechen
                </button>
                <button
                  className="corr-btn corr-btn-submit"
                  onClick={handleSubmit}
                  disabled={submitting || gesperrt || !form.date_start || !form.date_end}
                >
                  {submitting ? '…' : 'Einreichen'}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Absenzenliste */}
        <div className="bericht-scroll" style={{ marginTop: 8 }}>
          {loading && <div className="bericht-loading">Laden…</div>}
          {error && (
            <div className="action-result action-result-error" style={{ margin: '8px 24px' }}>{error}</div>
          )}
          {!loading && !error && absences.length === 0 && (
            <div className="bericht-loading" style={{ color: 'var(--muted)' }}>Keine Absenzen vorhanden.</div>
          )}
          {!loading && !error && absences.length > 0 && (
            <div className="bericht-table-wrap">
              <table className="bericht-table">
                <thead>
                  <tr>
                    <th>Typ</th>
                    <th>Von</th>
                    <th>Bis</th>
                    <th>Dauer</th>
                    <th>Status</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {absences.map((a, i) => (
                    <tr key={a.id ?? i}>
                      <td>{absenzLabel(a.type)}</td>
                      <td className="bericht-mono">{fmtTag(a.date_start)}</td>
                      <td className="bericht-mono">{fmtTag(a.date_end)}</td>
                      <td className="bericht-muted">{dayCount(a.date_start, a.date_end, canton, a.half_day)}</td>
                      <td>
                        <span className={
                          a.status === 'approved' ? 'bericht-positive' :
                          a.status === 'rejected' ? 'bericht-negative' :
                          'bericht-muted'
                        } style={{ fontWeight: 600, fontSize: 13 }}>
                          {STATUS_LABELS[a.status] ?? a.status}
                        </span>
                      </td>
                      <td>
                        {a.status === 'requested' && a.id && (
                          <button className="corr-btn corr-btn-cancel" disabled={zurueck === a.id}
                            onClick={() => void handleZurueckziehen(a.id)}>
                            {zurueck === a.id ? '…' : 'Zurückziehen'}
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Nav bar */}
      <div className="nav-bar">
        <div className="nav-item" onClick={onNavHome}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
            <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>
          </svg>
          <span>Home</span>
        </div>
        <div className="nav-item active">
          <svg viewBox="0 0 24 24" fill="none" stroke="#22c55e" strokeWidth="1.8">
            <circle cx="12" cy="12" r="10"/>
            <polyline points="12 6 12 12 16 14"/>
          </svg>
          <span>Arbeitszeit</span>
        </div>
        <div className="nav-item" onClick={onNavProfile}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
            <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/>
            <circle cx="12" cy="7" r="4"/>
          </svg>
          <span>Profil</span>
        </div>
      </div>
    </div>
  )
}
