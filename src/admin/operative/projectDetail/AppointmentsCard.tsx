// Kachel «Termine» in der Projektübersicht: mehrere Termine je Projekt planen,
// inkl. Team pro Termin. Bisher ging das nur in der Einsatzplanung (Kalender) —
// dort plant man aber vom Kalender her, nicht vom Projekt her.
//
// Reine Darstellung: der Entwurfs-Stand liegt im ProjectDetailScreen (dort wird
// er beim Speichern gegen den geladenen Stand diffed), die Regeln stehen in
// ../projectAppointments.ts.

import { useEffect, useState, type CSSProperties } from 'react'
import { AppointmentKind, APPOINTMENT_KIND_LABELS, APPOINTMENT_KINDS } from '../../../api/admin'
import { ConfirmDialog } from '../../components/ConfirmDialog'
import { DateTimeInput } from '../../components/DateTimeInput'
import {
  AppointmentDraft, applyStartDate, draftTeamNames, draftTitle, effectiveTeamIds, fmtDraftWhen,
  newAppointmentDraft, nextAppointment, noticeChanged, noticeSnapshot, pastAppointmentHint,
  suggestAppointmentKind, todayISO,
} from '../projectAppointments'
import { AppointmentNoticeDialog } from './AppointmentNoticeDialog'
import { TerminVorschlagDialog } from './TerminVorschlagDialog'
import { SonstigesWahlGeladen } from '../SonstigesWahl'
import { typWechsel } from '../sonstigesKategorien'
import { MarkierungWahlGeladen } from '../MarkierungWahl'
import { geladeneTerminFarben } from '../terminFarben'
import type { TerminVorschlag } from '../../../api/serviceBegleitung'

interface Props {
  appointments: AppointmentDraft[]
  // Funktionsform nur im Autosave-Pfad: nach dem Speichern eines Termins hat
  // die Maske die Liste vom Server neu — ein Array aus dem alten Render
  // überschriebe sie.
  onChange: (next: AppointmentDraft[] | ((prev: AppointmentDraft[]) => AppointmentDraft[])) => void
  staff: { id: string; name: string }[]
  // Projekt-Team aus der Einsatzplanungs-Kachel — gilt für jeden Termin ohne
  // eigenes Team.
  projectTeam: string[]
  /**
   * Selbst speichernde Maske (docs/specs/projektmaske-autosave.md §3.4): ein
   * Termin wird beim Zuklappen bzw. über «Termin speichern» gespeichert, ein
   * gespeicherter nach Rückfrage sofort entfernt. Fehlt das Objekt, gilt der
   * Knopf «Speichern» der Maske wie bisher.
   */
  autosave?: {
    commit: (key: string) => Promise<string>
    remove: (key: string) => Promise<string>
    isDirty: (d: AppointmentDraft) => boolean
  }
  /** Sprung in die Einsatzplanung auf die Woche des Termins (YYYY-MM-DD) —
   *  die Gegenrichtung zum Doppelklick dort (einsatzplanung-rueckmeldungen-2026-10.md §2.2).
   *  `teamIds`: das wirksame Team des Termins, damit die Planung auf dem Monteur
   *  aufgeht statt in der zuletzt benutzten Ansicht (WW-62). */
  onOpenSchedule?: (date: string, teamIds?: string[]) => void
  /**
   * Modul «termin_bestaetigung» an und ein Kundenprojekt: dann trägt
   * jeder gespeicherte Termin «Termin an Kunden senden»
   * (docs/specs/termin-bestaetigung-kunde.md). Nur zusammen mit `autosave` —
   * gesendet wird der gespeicherte Stand, nie ein Entwurf.
   */
  notice?: { customerEmail: string; objectAddress?: string }
  /** Art der Arbeit und Garantie-Häkchen der Maske — daraus wird der Termin-Typ
   *  eines neuen Termins vorbelegt (WW-67, suggestAppointmentKind). Es zählt der
   *  Stand in der Maske, auch ungespeichert. Fehlt es, bleibt es bei «Montage». */
  project?: { art_der_arbeit: string[] | null; is_warranty?: boolean | null }
  /**
   * Ist das Datum dieses Termins neu gesetzt? Nur dann steht der Hinweis «liegt
   * in der Vergangenheit» (WW-72) — nicht an jedem alten Termin, den man
   * aufklappt. Fehlt es, gilt ein Termin ohne id als neu (die Neu-Maske kennt
   * nur solche).
   */
  isDateChanged?: (d: AppointmentDraft) => boolean
  /**
   * Werkzeug «terminvorschlag» (docs/specs/servicebegleitung.md §6.6): Knopf «Termin
   * vorschlagen». «Übernehmen» legt einen Termin-Entwurf an und speichert ihn über
   * denselben Weg wie «+ Termin» — kein eigener Schreibpfad. Nur mit `autosave`.
   */
  vorschlag?: { projectId: string; terminwahl: boolean }
}

const isUnsaved = (d: AppointmentDraft) => !d.id

/** «30.10., 14:12» — wann der Kunde die Bestätigung bekam. */
function fmtSentAt(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return d.toLocaleString('de-CH', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
}

// Knopf, der wie ein Link aussieht (Sprung in die Einsatzplanung).
const LINK_BUTTON: CSSProperties = {
  background: 'none', border: 0, padding: 0, font: 'inherit', cursor: 'pointer',
  color: 'var(--primary)', textDecoration: 'underline', textUnderlineOffset: 2,
}

export default function AppointmentsCard({
  appointments, onChange, staff, projectTeam, autosave, onOpenSchedule, notice, project,
  isDateChanged = isUnsaved, vorschlag,
}: Props) {
  // Nur ein Termin ist gleichzeitig aufgeklappt — sonst wird die Kachel bei
  // vier Terminen unübersichtlich lang.
  const [openKey, setOpenKey] = useState<string | null>(null)
  // Autosave: Fehler je Termin (stehen im Termin, nicht über der Maske), der
  // Termin, der gerade gespeichert wird, und die offene Entfernen-Rückfrage.
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [busyKey, setBusyKey] = useState<string | null>(null)
  const [confirmRemove, setConfirmRemove] = useState<AppointmentDraft | null>(null)
  // Offener Dialog «Termin an Kunden senden» und die Bestätigung danach.
  const [noticeFor, setNoticeFor] = useState<AppointmentDraft | null>(null)
  const [noticeInfo, setNoticeInfo] = useState<Record<string, string>>({})
  const [vorschlagOffen, setVorschlagOffen] = useState(false)
  // Übernommener Vorschlag: speichern, sobald der Entwurf in der Liste angekommen ist.
  const [zuSpeichern, setZuSpeichern] = useState<string | null>(null)

  useEffect(() => {
    if (!zuSpeichern || !autosave || !appointments.some(d => d.key === zuSpeichern)) return
    const key = zuSpeichern
    setZuSpeichern(null)
    setBusyKey(key)
    void autosave.commit(key).then(err => {
      setBusyKey(null)
      setErrors(e => ({ ...e, [key]: err }))
      if (!err) setOpenKey(null)
    })
  }, [appointments, zuSpeichern, autosave])

  /** Den offenen Termin speichern, falls geändert. false = ungültig/fehlgeschlagen, er bleibt offen. */
  async function commitOpen(): Promise<boolean> {
    if (!autosave || !openKey) return true
    const cur = appointments.find(x => x.key === openKey)
    if (!cur || !autosave.isDirty(cur)) return true
    const key = openKey
    setBusyKey(key)
    const err = await autosave.commit(key)
    setBusyKey(null)
    setErrors(e => ({ ...e, [key]: err }))
    return !err
  }

  // Ohne Autosave synchron wie bisher — der Knopf «Speichern» der Maske übernimmt.
  function toggle(key: string) {
    if (!autosave) { setOpenKey(openKey === key ? null : key); return }
    void commitOpen().then(ok => { if (ok) setOpenKey(openKey === key ? null : key) })
  }

  async function saveOpen() {
    if (await commitOpen()) setOpenKey(null)
  }

  async function confirmRemoveNow() {
    const d = confirmRemove
    setConfirmRemove(null)
    if (!d || !autosave) return
    const err = await autosave.remove(d.key)
    if (err) setErrors(e => ({ ...e, [d.key]: err }))
    else if (openKey === d.key) setOpenKey(null)
  }

  const today = todayISO()
  const next = nextAppointment(appointments, today)

  function patch(key: string, changes: Partial<AppointmentDraft>) {
    onChange(appointments.map(d => d.key === key ? { ...d, ...changes } : d))
  }

  function addAppointment() {
    if (!autosave) { appendDraft(); return }
    void commitOpen().then(ok => { if (ok) appendDraft() })
  }

  function uebernimmVorschlag(v: TerminVorschlag, kind: AppointmentKind) {
    setVorschlagOffen(false)
    void commitOpen().then(ok => {
      if (!ok) return
      const draft = { ...newAppointmentDraft(kind), startDate: v.datum, startTime: v.start, endTime: v.ende,
                      ownTeam: true, monteurIds: [v.staff_id] }
      onChange(prev => [...prev, draft])
      setOpenKey(draft.key)
      setZuSpeichern(draft.key)
    })
  }

  function appendDraft() {
    const draft = newAppointmentDraft(suggestAppointmentKind(project, appointments.map(d => d.kind)))
    if (autosave) onChange(prev => [...prev, draft])
    else onChange([...appointments, draft])
    setOpenKey(draft.key)
  }

  function removeAppointment(key: string) {
    onChange(appointments.filter(d => d.key !== key))
    if (openKey === key) setOpenKey(null)
  }

  function toggleMonteur(d: AppointmentDraft, id: string) {
    patch(d.key, {
      monteurIds: d.monteurIds.includes(id)
        ? d.monteurIds.filter(x => x !== id)
        : [...d.monteurIds, id],
    })
  }

  return (
    <div className="admin-table-wrap" style={{ padding: 24 }}>
      <div className="admin-section-title">Termine</div>
      <div style={{ fontSize: 12, color: 'var(--muted)', marginBottom: 12 }}>
        Beliebig viele Termine je Projekt (z.B. Ausmass vorab, Montage später). Ohne eigene
        Auswahl gilt beim Termin das Projekt-Team aus der Einsatzplanung. Termine erscheinen
        im Einsatz-Kalender und werden {autosave
          ? <>beim Zuklappen gespeichert — erst dann erfahren die Monteure davon.</>
          : <>mit «Speichern» übernommen.</>}
      </div>

      <div className="project-appt-next">
        {next
          ? <><strong>Nächster Termin:</strong> {draftTitle(next)} · {fmtDraftWhen(next)}
              {(() => {
                const team = draftTeamNames(next, projectTeam, staff)
                if (!team.names) return null
                return <> · {team.fromProject ? 'Projekt-Team' : 'Team'}: {team.names}</>
              })()}
              {onOpenSchedule && next.startDate && (
                <> · <button type="button" style={LINK_BUTTON}
                    onClick={() => onOpenSchedule(next.startDate, effectiveTeamIds(next, projectTeam))}>
                    In Einsatzplanung zeigen</button></>
              )}
            </>
          : <><span style={{ color: 'var(--muted)' }}>Kein künftiger Termin geplant.</span>
              {/* Auch ohne Termin in die Planung springen — ab heute, auf das
                  Projekt-Team (WW-95). */}
              {onOpenSchedule && (
                <> · <button type="button" style={LINK_BUTTON}
                    onClick={() => onOpenSchedule(todayISO(), projectTeam)}>
                    In Einsatzplanung öffnen</button></>
              )}
            </>}
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 12 }}>
        {appointments.length === 0 && (
          <div style={{ fontSize: 13, color: 'var(--muted)' }}>Noch keine Termine geplant.</div>
        )}

        {appointments.map(d => {
          const open = openKey === d.key
          const team = draftTeamNames(d, projectTeam, staff)
          // Ohne Monteur «verschwindet» der Termin aus der Einsatzplanung —
          // Speichern lehnt ihn ab (validateDraftTeams), hier schon sichtbar.
          const noMonteur = effectiveTeamIds(d, projectTeam).length === 0
          // Nur ein Hinweis, keine Sperre (WW-72) — «Termin speichern» bleibt frei.
          const pastHint = open && isDateChanged(d) ? pastAppointmentHint(d.startDate, d.endDate, today) : null
          return (
            <div key={d.key} className={`project-appt-item${open ? ' open' : ''}`}>
              <div className="project-appt-head">
                <button
                  type="button"
                  className="project-appt-summary"
                  onClick={() => toggle(d.key)}
                  aria-expanded={open}
                >
                  <span className="project-appt-kind">{draftTitle(d)}</span>
                  <span className="project-appt-when">{fmtDraftWhen(d)}</span>
                  <span
                    className="project-appt-team"
                    style={noMonteur ? { color: 'var(--danger)' } : undefined}
                  >
                    {team.names
                      ? `${team.fromProject ? 'Projekt-Team' : 'Team'}: ${team.names}`
                      : noMonteur ? 'Kein Monteur gewählt' : 'Kein Team'}
                  </span>
                </button>
                {/* Jeder Termin springt in die Planung, nicht nur der nächste (WW-112):
                    wer den dritten Termin verschieben will, landet auf dessen Woche. */}
                {onOpenSchedule && d.startDate && (
                  <button type="button" style={{ ...LINK_BUTTON, fontSize: 12, whiteSpace: 'nowrap' }}
                    aria-label={`${draftTitle(d)} ${fmtDraftWhen(d)} in der Einsatzplanung zeigen`}
                    onClick={() => onOpenSchedule(d.startDate, effectiveTeamIds(d, projectTeam))}>
                    In Einsatzplanung
                  </button>
                )}
                <button
                  type="button"
                  className="admin-btn-icon danger"
                  title="Termin entfernen"
                  aria-label="Termin entfernen"
                  onClick={() => {
                    if (autosave && d.id) setConfirmRemove(d)
                    else removeAppointment(d.key)
                  }}
                >
                  ✕
                </button>
              </div>

              {open && (
                <div className="project-appt-editor">
                  <div className="admin-form-row">
                    <div className="admin-form-group" style={{ margin: 0 }}>
                      <label className="admin-form-label">Termin-Typ</label>
                      <select
                        className="admin-form-select"
                        aria-label="Termin-Typ"
                        value={d.kind}
                        onChange={e => {
                          const kind = e.target.value as AppointmentKind
                          patch(d.key, { kind, colorCategory: typWechsel(kind, d.colorCategory, geladeneTerminFarben()) })
                        }}
                      >
                        {APPOINTMENT_KINDS.map(k => (
                          <option key={k} value={k}>{APPOINTMENT_KIND_LABELS[k]}</option>
                        ))}
                      </select>
                    </div>
                    {/* «Sonstiges» wählt seine Terminfarbe (Spec §8, SonstigesWahl), die
                        übrigen Typen höchstens die Markierung, etwa «Reservation» (§9). */}
                    {d.kind === 'sonstiges' && (
                      <SonstigesWahlGeladen value={d.colorCategory}
                                            onChange={(k, label) => patch(d.key, { colorCategory: k, label })} />
                    )}
                    {d.kind === 'sonstiges' && !d.colorCategory && (
                      <div className="admin-form-group" style={{ margin: 0 }}>
                        <label className="admin-form-label">Bezeichnung</label>
                        <input
                          className="admin-form-input"
                          aria-label="Bezeichnung"
                          value={d.label}
                          onChange={e => patch(d.key, { label: e.target.value })}
                          placeholder="z.B. Besprechung vor Ort"
                        />
                      </div>
                    )}
                    {d.kind !== 'sonstiges' && (
                      <MarkierungWahlGeladen value={d.colorCategory}
                                             onChange={k => patch(d.key, { colorCategory: k })} />
                    )}
                  </div>

                  <div className="admin-form-row">
                    <div className="admin-form-group" style={{ margin: 0 }}>
                      <label className="admin-form-label">Start (Datum)</label>
                      <DateTimeInput
                        className="admin-form-input" type="date"
                        aria-label="Start (Datum)"
                        value={d.startDate}
                        onValueChange={v => patch(d.key, applyStartDate(d, v))}
                      />
                    </div>
                    <div className="admin-form-group" style={{ margin: 0 }}>
                      <label className="admin-form-label">
                        Ende (Datum) <span style={{ fontWeight: 400, color: 'var(--muted)' }}>leer = eintägig</span>
                      </label>
                      <DateTimeInput
                        className="admin-form-input" type="date"
                        aria-label="Ende (Datum)"
                        value={d.endDate}
                        min={d.startDate || undefined}
                        onValueChange={v => patch(d.key, { endDate: v })}
                      />
                    </div>
                    <div className="admin-form-group" style={{ margin: 0 }}>
                      <label className="admin-form-label">
                        Startzeit <span style={{ fontWeight: 400, color: 'var(--muted)' }}>{d.endDate > d.startDate ? 'am ersten Tag' : 'leer = ganztägig'}</span>
                      </label>
                      <DateTimeInput
                        className="admin-form-input" type="time"
                        aria-label="Startzeit"
                        value={d.startTime}
                        onValueChange={v => patch(d.key, { startTime: v })}
                      />
                    </div>
                    <div className="admin-form-group" style={{ margin: 0 }}>
                      <label className="admin-form-label">
                        Endzeit {d.endDate > d.startDate && <span style={{ fontWeight: 400, color: 'var(--muted)' }}>am letzten Tag</span>}
                      </label>
                      <DateTimeInput
                        className="admin-form-input" type="time"
                        aria-label="Endzeit"
                        value={d.endTime}
                        onValueChange={v => patch(d.key, { endTime: v })}
                      />
                    </div>
                  </div>
                  {pastHint && (
                    <div className="admin-form-hint-warn" role="status" style={{ marginTop: 0 }}>
                      {pastHint}
                    </div>
                  )}

                  <div className="admin-form-group" style={{ margin: 0 }}>
                    <label className="project-appt-own-team">
                      <input
                        type="checkbox"
                        checked={d.ownTeam}
                        onChange={e => patch(d.key, { ownTeam: e.target.checked })}
                      />
                      Eigenes Team für diesen Termin
                      {noMonteur && <span style={{ color: 'var(--danger)' }}> *</span>}
                    </label>
                    {d.ownTeam ? (
                      <>
                        <div className="project-team-chips">
                          {staff.length === 0 && (
                            <span style={{ color: 'var(--muted)', fontSize: 13 }}>Keine Mitarbeiter gefunden.</span>
                          )}
                          {staff.map(s => {
                            // Lead = der zuerst angewählte Monteur, rot wie in der
                            // Einsatzplanung und in der Projekt-Team-Kachel darüber.
                            const lead = d.monteurIds[0] === s.id
                            return (
                              <button
                                key={s.id}
                                type="button"
                                className={`project-team-chip${d.monteurIds.includes(s.id) ? ' active' : ''}${lead ? ' lead' : ''}`}
                                title={lead ? 'Lead-Monteur (zuerst gewählt)' : undefined}
                                onClick={() => toggleMonteur(d, s.id)}
                              >
                                {s.name}
                              </button>
                            )
                          })}
                          {d.monteurIds.length === 0 && !noMonteur && (
                            <span style={{ color: 'var(--muted)', fontSize: 12, alignSelf: 'center' }}>
                              Keine Auswahl = Projekt-Team.
                            </span>
                          )}
                        </div>
                        {d.monteurIds.length > 1 && (
                          <div style={{ fontSize: 12, color: 'var(--muted)', marginTop: 6 }}>
                            Rot = Lead-Monteur (der zuerst gewählte). Abwählen und neu wählen ändert ihn.
                          </div>
                        )}
                      </>
                    ) : (
                      <div style={{ fontSize: 12, color: 'var(--muted)', marginTop: 4 }}>
                        Es gilt das Projekt-Team{team.names ? `: ${team.names}` : ' (noch niemand zugeteilt)'}.
                      </div>
                    )}
                    {noMonteur && (
                      <div role="alert" style={{ fontSize: 12, color: 'var(--danger)', marginTop: 6 }}>
                        Mindestens ein Monteur ist nötig — hier auswählen oder das Projekt-Team oben
                        besetzen. Ohne Monteur fehlt der Termin im Wochenplan und in der App.
                      </div>
                    )}
                  </div>
                  {autosave && (
                    <div className="project-appt-save">
                      {errors[d.key] && (
                        <div className="admin-form-error" role="alert">{errors[d.key]}</div>
                      )}
                      <button
                        type="button"
                        className="admin-btn admin-btn-sm admin-btn-primary"
                        disabled={busyKey === d.key || !autosave.isDirty(d)}
                        onClick={() => { void saveOpen() }}
                      >
                        {busyKey === d.key ? 'Speichern…' : autosave.isDirty(d) ? 'Termin speichern' : 'Gespeichert'}
                      </button>
                    </div>
                  )}
                </div>
              )}
              {autosave && !open && errors[d.key] && (
                <div className="admin-form-error" role="alert">{errors[d.key]}</div>
              )}
              {autosave && notice && d.id && (() => {
                // Gesendet wird der gespeicherte Stand: mit ungespeicherten Änderungen
                // bekäme der Kunde etwas anderes, als in der Planung steht.
                const dirty = autosave.isDirty(d)
                const changed = noticeChanged(d)
                const label = !d.notice ? 'Termin an Kunden senden'
                  : changed ? 'Aktualisierung senden' : 'Erneut senden'
                return (
                  <div className="project-appt-notice"
                       style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8,
                                fontSize: 12, color: 'var(--muted)', marginTop: 4 }}>
                    {d.notice && (
                      <span style={changed ? { color: 'var(--danger)' } : undefined}>
                        {changed
                          ? 'Seit dem Versand an den Kunden geändert — er hat noch den alten Stand.'
                          : `An Kunden gesendet am ${fmtSentAt(d.notice.sentAt)}`}
                      </span>
                    )}
                    <button
                      type="button"
                      className="admin-btn admin-btn-sm admin-btn-secondary"
                      disabled={dirty}
                      title={dirty ? 'Zuerst den Termin speichern' : undefined}
                      onClick={() => setNoticeFor(d)}
                    >
                      {label}
                    </button>
                    {noticeInfo[d.key] && <span role="status">{noticeInfo[d.key]}</span>}
                  </div>
                )
              })()}
            </div>
          )
        })}
      </div>

      <button
        type="button"
        className="admin-btn admin-btn-secondary"
        style={{ marginTop: 12 }}
        onClick={addAppointment}
      >
        + Termin hinzufügen
      </button>
      {vorschlag && autosave && (
        <button type="button" className="admin-btn admin-btn-secondary" style={{ marginTop: 12, marginLeft: 8 }}
                onClick={() => setVorschlagOffen(true)}>
          Termin vorschlagen
        </button>
      )}
      {vorschlagOffen && vorschlag && (
        <TerminVorschlagDialog
          projectId={vorschlag.projectId}
          staff={staff}
          kindVorschlag={suggestAppointmentKind(project, appointments.map(d => d.kind))}
          terminwahl={vorschlag.terminwahl}
          onUebernehmen={uebernimmVorschlag}
          onClose={() => setVorschlagOffen(false)}
        />
      )}

      {confirmRemove && (
        <ConfirmDialog
          title="Termin entfernen?"
          message={<>
            {draftTitle(confirmRemove)} · {fmtDraftWhen(confirmRemove)} wird sofort entfernt.
            Betroffene Monteure werden benachrichtigt.
            {confirmRemove.notice && (
              <> Der Kunde hat eine Terminbestätigung erhalten — informieren Sie ihn über die Absage.</>
            )}
          </>}
          confirmLabel="Entfernen"
          variant="danger"
          onCancel={() => setConfirmRemove(null)}
          onConfirm={() => { void confirmRemoveNow() }}
        />
      )}

      {noticeFor && notice && (
        <AppointmentNoticeDialog
          draft={noticeFor}
          defaultEmail={notice.customerEmail}
          isUpdate={noticeChanged(noticeFor)}
          objectAddress={notice.objectAddress}
          onClose={() => setNoticeFor(null)}
          onSent={result => {
            const sent = noticeFor
            setNoticeFor(null)
            // Versandstand lokal nachführen — der Server hat ihn gespeichert, die Liste
            // muss dafür nicht neu geladen werden.
            onChange(prev => prev.map(x => x.key === sent.key
              ? { ...x, notice: { sentAt: result.sent_at, to: result.to, snapshot: noticeSnapshot(x) } }
              : x))
            setNoticeInfo(info => ({
              ...info,
              [sent.key]: result.recorded
                ? `Gesendet an ${result.to}.`
                : `Gesendet an ${result.to} — der Versandstand liess sich nicht speichern.`,
            }))
          }}
        />
      )}
    </div>
  )
}
