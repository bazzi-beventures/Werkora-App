// @vitest-environment node
import { describe, it, expect } from 'vitest'
import {
  AppointmentDraft, appointmentsFollowingProjectTeam, applyStartDate, apptToDraft,
  diffAppointments, draftDateChanged, draftPayload, draftTeamNames, draftTitle, effectiveTeamIds, emptyDraft,
  fmtDraftWhen, isOpenAppointment, newAppointmentDraft, nextAppointment, nextAppointmentSummary,
  normalizeDrafts, pastAppointmentHint,
  pinProjectTeam, sortDrafts, suggestAppointmentKind, teamlessFollowersError, teamsDiffer, todayISO,
  validateDraftTeams, validateDrafts,
} from './projectAppointments'
import type { ProjectAppointment } from '../../api/admin'

function draft(over: Partial<AppointmentDraft> = {}): AppointmentDraft {
  return { ...emptyDraft(), startDate: '2026-08-18', ...over }
}

describe('apptToDraft', () => {
  it('übernimmt Zeitstempel gekürzt und leitet «eigenes Team» aus monteur_ids ab', () => {
    const row: ProjectAppointment = {
      id: 'a-1', project_id: 'p-1',
      start_date: '2026-08-18', end_date: null,
      start_time: '07:30:00', end_time: '12:00:00',
      kind: 'aufmass', label: null, monteur_ids: ['s-1'],
    }
    expect(apptToDraft(row)).toMatchObject({
      key: 'a-1', id: 'a-1', startDate: '2026-08-18', endDate: '',
      startTime: '07:30', endTime: '12:00', kind: 'aufmass', label: '',
      ownTeam: true, monteurIds: ['s-1'],
    })
  })

  it('ohne Termin-Team gilt das Projekt-Team (ownTeam false)', () => {
    const row: ProjectAppointment = {
      id: 'a-2', project_id: 'p-1', start_date: '2026-08-18', end_date: null,
      start_time: null, end_time: null, kind: 'montage', label: null, monteur_ids: null,
    }
    expect(apptToDraft(row).ownTeam).toBe(false)
    expect(apptToDraft(row).monteurIds).toEqual([])
  })
})

describe('newAppointmentDraft', () => {
  it('legt einen von Hand geplanten Termin mit gesetztem «eigenes Team» an', () => {
    const d = newAppointmentDraft('aufmass')
    expect(d).toMatchObject({ id: null, kind: 'aufmass', ownTeam: true, monteurIds: [] })
  })

  // Das Häkchen öffnet nur die Auswahl — ohne gewählten Monteur bleibt der
  // Termin am Projekt-Team, wie bisher.
  it('bleibt ohne Auswahl fachlich beim Projekt-Team', () => {
    const d = { ...newAppointmentDraft(), startDate: '2026-08-18' }
    expect(draftPayload(d).monteur_ids).toEqual([])
  })

  // emptyDraft bleibt der neutrale Ausgangsstand (u.a. für den aus der
  // Einsatzplanung vorbelegten Ersttermin).
  it('lässt emptyDraft unangetastet', () => {
    expect(emptyDraft().ownTeam).toBe(false)
  })
})

describe('draftPayload', () => {
  it('sendet leere Felder als \'\' — nur so löscht der Partial-PATCH sie', () => {
    expect(draftPayload(draft({ endDate: '', startTime: '', endTime: '' }))).toMatchObject({
      start_date: '2026-08-18', end_date: '', start_time: '', end_time: '',
    })
  })

  it('leert das Termin-Team, wenn «eigenes Team» aus ist', () => {
    expect(draftPayload(draft({ ownTeam: false, monteurIds: ['s-1'] })).monteur_ids).toEqual([])
    expect(draftPayload(draft({ ownTeam: true, monteurIds: ['s-1'] })).monteur_ids).toEqual(['s-1'])
  })

  it('schickt das Freitext-Label nur beim Typ «sonstiges»', () => {
    expect(draftPayload(draft({ kind: 'montage', label: 'Rest' })).label).toBe('')
    expect(draftPayload(draft({ kind: 'sonstiges', label: '  Besprechung ' })).label).toBe('Besprechung')
  })
})

describe('applyStartDate', () => {
  it('füllt ein leeres Enddatum mit dem Startdatum', () => {
    expect(applyStartDate(draft({ startDate: '', endDate: '' }), '2026-08-18'))
      .toEqual({ startDate: '2026-08-18', endDate: '2026-08-18' })
  })

  it('zieht ein eintägiges Enddatum mit, wenn der Start verschoben wird', () => {
    expect(applyStartDate(draft({ startDate: '2026-08-18', endDate: '2026-08-18' }), '2026-08-25'))
      .toEqual({ startDate: '2026-08-25', endDate: '2026-08-25' })
  })

  it('lässt einen echten Zeitraum stehen', () => {
    expect(applyStartDate(draft({ startDate: '2026-08-18', endDate: '2026-08-20' }), '2026-08-19'))
      .toEqual({ startDate: '2026-08-19' })
  })

  it('räumt das mitgezogene Enddatum wieder ab, wenn der Start geleert wird', () => {
    expect(applyStartDate(draft({ startDate: '2026-08-18', endDate: '2026-08-18' }), ''))
      .toEqual({ startDate: '', endDate: '' })
  })
})

describe('validateDrafts', () => {
  it('akzeptiert einen vollständigen Termin', () => {
    expect(validateDrafts([draft({ startTime: '07:30', endTime: '12:00' })])).toBeNull()
  })

  it('meldet ein fehlendes Startdatum mit Position', () => {
    expect(validateDrafts([draft(), draft({ startDate: '' })])).toBe('2. Termin: Startdatum fehlt.')
  })

  it('meldet ein Enddatum vor dem Startdatum', () => {
    expect(validateDrafts([draft({ endDate: '2026-08-17' })])).toMatch(/Enddatum/)
  })

  it('meldet eine Endzeit vor der Startzeit am selben Tag', () => {
    expect(validateDrafts([draft({ startTime: '12:00', endTime: '07:30' })])).toMatch(/Endzeit/)
  })

  it('erlaubt eine «rückwärts» wirkende Zeit über mehrere Tage', () => {
    expect(validateDrafts([
      draft({ endDate: '2026-08-20', startTime: '12:00', endTime: '07:30' }),
    ])).toBeNull()
  })
})

describe('Monteur-Pflicht', () => {
  it('effektives Team: eigenes Team, sonst (auch bei leerem Häkchen) das Projekt-Team', () => {
    expect(effectiveTeamIds(draft({ ownTeam: true, monteurIds: ['s-2'] }), ['s-1'])).toEqual(['s-2'])
    expect(effectiveTeamIds(draft({ ownTeam: true, monteurIds: [] }), ['s-1'])).toEqual(['s-1'])
    expect(effectiveTeamIds(draft({ ownTeam: false, monteurIds: ['s-2'] }), ['s-1'])).toEqual(['s-1'])
  })

  it('lehnt einen neuen Termin ohne jeden Monteur ab (Fehlerbild: Termin verschwindet)', () => {
    const neu = newAppointmentDraft()
    const err = validateDraftTeams([{ ...neu, startDate: '2026-10-01' }], [], [])
    expect(err).toMatch(/^1\. Termin: Kein Monteur eingeplant/)
  })

  it('ein neuer Termin ohne eigene Auswahl ist ok, wenn das Projekt-Team besetzt ist', () => {
    expect(validateDraftTeams([draft({ ownTeam: true, monteurIds: [] })], [], ['s-1'])).toBeNull()
    expect(validateDraftTeams([draft()], [], ['s-1'])).toBeNull()
  })

  it('lässt einen unveränderten Altbestand ohne Team durch — er darf das Speichern nicht blockieren', () => {
    const alt = draft({ id: 'a-1', key: 'a-1' })
    expect(validateDraftTeams([alt], [alt], [])).toBeNull()
  })

  it('prüft einen geänderten gespeicherten Termin ohne Team', () => {
    const alt = draft({ id: 'a-1', key: 'a-1' })
    const geaendert = { ...alt, startTime: '08:00' }
    expect(validateDraftTeams([geaendert], [alt], [])).toMatch(/^1\. Termin: /)
  })

  it('nennt die Nummer des betroffenen Termins', () => {
    const ok = draft({ ownTeam: true, monteurIds: ['s-1'] })
    const leer = draft()
    expect(validateDraftTeams([ok, leer], [], [])).toMatch(/^2\. Termin: /)
  })

  it('Rückfrage «Überall übernehmen» mit leerem Projekt-Team: Meldung in Ein- und Mehrzahl', () => {
    expect(teamlessFollowersError(1)).toMatch(/^Ein bestehender Termin hätte /)
    expect(teamlessFollowersError(3)).toMatch(/^3 bestehende Termine hätten /)
  })
})

describe('diffAppointments', () => {
  const saved = [
    draft({ key: 'a-1', id: 'a-1', startDate: '2026-08-18' }),
    draft({ key: 'a-2', id: 'a-2', startDate: '2026-08-20' }),
  ]

  it('ist leer, solange nichts angefasst wurde', () => {
    const d = diffAppointments(saved, saved.map(x => ({ ...x })))
    expect(d).toEqual({ create: [], update: [], removeIds: [] })
  })

  it('erkennt Anlegen, Ändern und Löschen in einem Durchgang', () => {
    const current = [
      { ...saved[0], startTime: '07:30' },
      draft({ startDate: '2026-09-01' }),
    ]
    const d = diffAppointments(saved, current)
    expect(d.update.map(x => x.id)).toEqual(['a-1'])
    expect(d.create).toHaveLength(1)
    expect(d.removeIds).toEqual(['a-2'])
  })

  it('wertet eine bloss umsortierte Monteur-Auswahl nicht als Änderung', () => {
    const before = [draft({ key: 'a-1', id: 'a-1', ownTeam: true, monteurIds: ['s-1', 's-2'] })]
    const after = [draft({ key: 'a-1', id: 'a-1', ownTeam: true, monteurIds: ['s-2', 's-1'] })]
    expect(diffAppointments(before, after).update).toEqual([])
  })

  it('wertet ein abgewähltes «eigenes Team» als Änderung', () => {
    const before = [draft({ key: 'a-1', id: 'a-1', ownTeam: true, monteurIds: ['s-1'] })]
    const after = [{ ...before[0], ownTeam: false }]
    expect(diffAppointments(before, after).update.map(x => x.id)).toEqual(['a-1'])
  })
})

describe('normalizeDrafts', () => {
  it('macht die Reihenfolge im Formular für den Dirty-Vergleich irrelevant', () => {
    const a = draft({ key: 'a-1', id: 'a-1', startDate: '2026-08-18' })
    const b = draft({ key: 'a-2', id: 'a-2', startDate: '2026-08-20' })
    expect(normalizeDrafts([a, b])).toEqual(normalizeDrafts([b, a]))
  })
})

describe('sortDrafts', () => {
  it('sortiert chronologisch, ganztägige Termine nach getakteten desselben Tages', () => {
    const list = [
      draft({ key: 'c', startDate: '2026-08-20' }),
      draft({ key: 'b', startDate: '2026-08-18' }),
      draft({ key: 'a', startDate: '2026-08-18', startTime: '07:30' }),
      draft({ key: 'd', startDate: '' }),
    ]
    expect(sortDrafts(list).map(d => d.key)).toEqual(['a', 'b', 'c', 'd'])
  })
})

describe('nextAppointment', () => {
  const list = [
    draft({ key: 'alt', startDate: '2026-08-01' }),
    draft({ key: 'laufend', startDate: '2026-08-10', endDate: '2026-08-20' }),
    draft({ key: 'kommend', startDate: '2026-09-01' }),
  ]

  it('nimmt den laufenden mehrtägigen Termin als nächsten', () => {
    expect(nextAppointment(list, '2026-08-14')?.key).toBe('laufend')
  })

  it('überspringt vergangene Termine', () => {
    expect(nextAppointment(list, '2026-08-25')?.key).toBe('kommend')
  })

  it('gibt null zurück, wenn nichts mehr ansteht', () => {
    expect(nextAppointment(list, '2026-12-01')).toBeNull()
  })

  it('ignoriert Termine ohne Datum', () => {
    expect(nextAppointment([draft({ startDate: '' })], '2026-08-14')).toBeNull()
  })
})

// Die Regel «läuft noch oder steht bevor» steht seit dem Aufräumen der
// Ersttermin-Fehlergruppe nur noch einmal da: nextAppointment (Projektmaske) und
// der Termin-Editor der Einsatzplanung (ProjectScheduleScreen, snake_case-Zeilen)
// rufen dieselbe Funktion. Der Editor mass vorher am Startdatum und sprang mitten
// in einem laufenden mehrtägigen Einsatz auf den übernächsten Termin.
// Pendant zu db/project_appointments.py::is_open_appointment.
describe('isOpenAppointment', () => {
  it('zählt heute noch als offen — der Tag läuft', () => {
    expect(isOpenAppointment('2026-08-14', null, '2026-08-14')).toBe(true)
  })

  it('misst am Ende, nicht am Start', () => {
    expect(isOpenAppointment('2026-08-10', '2026-08-20', '2026-08-14')).toBe(true)
  })

  it('ohne Enddatum gilt das Startdatum (eintägig)', () => {
    expect(isOpenAppointment('2026-08-13', null, '2026-08-14')).toBe(false)
  })

  it('vorbei ist vorbei', () => {
    expect(isOpenAppointment('2026-08-01', '2026-08-02', '2026-08-14')).toBe(false)
  })

  it('ohne Datum nie offen', () => {
    expect(isOpenAppointment('', null, '2026-08-14')).toBe(false)
    expect(isOpenAppointment(null, null, '2026-08-14')).toBe(false)
  })

  it('verträgt einen Zeitstempel statt eines Datums', () => {
    expect(isOpenAppointment('2026-08-20T00:00:00', null, '2026-08-14')).toBe(true)
  })
})

describe('Anzeige', () => {
  // Wochentags-Abkürzung je nach ICU-Daten mal mit, mal ohne Punkt ("Di"/"Di.") —
  // geprüft wird der Aufbau der Zeile, nicht die Locale-Schreibweise.
  it('zeigt Datum und Zeitfenster, mehrtägig mit Enddatum', () => {
    expect(fmtDraftWhen(draft({ startTime: '07:30', endTime: '12:00' })))
      .toMatch(/^Di\.?, 18\.08\.2026 · 07:30–12:00$/)
    expect(fmtDraftWhen(draft({ endDate: '2026-08-20' })))
      .toMatch(/^Di\.?, 18\.08\.2026 – Do\.?, 20\.08\.2026 · ganztägig$/)
  })

  it('nennt einen Termin ohne Datum beim Namen', () => {
    expect(fmtDraftWhen(draft({ startDate: '' }))).toBe('Kein Datum')
  })

  it('nutzt beim Typ «sonstiges» den Freitext als Überschrift', () => {
    expect(draftTitle(draft({ kind: 'sonstiges', label: 'Begehung' }))).toBe('Begehung')
    expect(draftTitle(draft({ kind: 'sonstiges', label: '' }))).toBe('Sonstiges')
    expect(draftTitle(draft({ kind: 'aufmass' }))).toBe('Ausmass')
  })

  it('fällt ohne Termin-Team auf das Projekt-Team zurück', () => {
    const staff = [{ id: 's-1', name: 'Marvin' }, { id: 's-2', name: 'Petra' }]
    expect(draftTeamNames(draft(), ['s-2'], staff)).toEqual({ names: 'Petra', fromProject: true })
    expect(draftTeamNames(draft({ ownTeam: true, monteurIds: ['s-1'] }), ['s-2'], staff))
      .toEqual({ names: 'Marvin', fromProject: false })
  })
})

describe('todayISO', () => {
  it('nimmt das LOKALE Datum — mit UTC gälte am Abend schon der Folgetag', () => {
    // 23:30 lokal: toISOString() läge in Zeitzonen östlich von UTC bereits im
    // nächsten Tag und würde den heutigen Termin aus «nächster Termin» kippen.
    const d = new Date(2026, 7, 14, 23, 30)
    expect(todayISO(d)).toBe('2026-08-14')
  })
})

describe('Projekt-Team-Wechsel', () => {
  const gespeichertOhneTeam = draft({ key: 'a-1', id: 'a-1' })
  const gespeichertMitTeam = draft({ key: 'a-2', id: 'a-2', ownTeam: true, monteurIds: ['s-9'] })
  const neu = draft({ key: 'neu-1', id: null })

  it('betrifft nur gespeicherte Termine ohne eigenes Team', () => {
    const list = [gespeichertOhneTeam, gespeichertMitTeam, neu]
    expect(appointmentsFollowingProjectTeam(list).map(d => d.key)).toEqual(['a-1'])
  })

  it('lässt den gerade geöffneten Termin aus — dort ist die Änderung gewollt', () => {
    const zweiter = draft({ key: 'a-3', id: 'a-3' })
    const list = [gespeichertOhneTeam, zweiter]
    expect(appointmentsFollowingProjectTeam(list, 'a-3').map(d => d.key)).toEqual(['a-1'])
  })

  it('teamsDiffer ignoriert die Reihenfolge (die ist nur die Disposition)', () => {
    expect(teamsDiffer(['s-1', 's-2'], ['s-2', 's-1'])).toBe(false)
    expect(teamsDiffer(['s-1'], ['s-1', 's-2'])).toBe(true)
    expect(teamsDiffer([], ['s-1'])).toBe(true)
  })

  it('pinProjectTeam schreibt das bisherige Team als eigenes Termin-Team fest', () => {
    const list = [gespeichertOhneTeam, gespeichertMitTeam]
    const pinned = pinProjectTeam(list, new Set(['a-1']), ['s-1', 's-2'])
    expect(pinned[0]).toMatchObject({ ownTeam: true, monteurIds: ['s-1', 's-2'] })
    // Der Termin mit eigenem Team bleibt unangetastet.
    expect(pinned[1]).toBe(gespeichertMitTeam)
    // Festgeschriebenes Team geht als echtes Termin-Team an die API.
    expect(draftPayload(pinned[0]).monteur_ids).toEqual(['s-1', 's-2'])
  })

  it('nach dem Festschreiben zählt der Termin nicht mehr als Mitläufer', () => {
    const pinned = pinProjectTeam([gespeichertOhneTeam], new Set(['a-1']), ['s-1'])
    expect(appointmentsFollowingProjectTeam(pinned)).toEqual([])
  })
})

describe('nextAppointmentSummary (Projektliste, WW-4)', () => {
  it('eintägig mit Zeitfenster: Datum + Zeit, Typ als Titel', () => {
    const s = nextAppointmentSummary({
      start_date: '2026-10-28', end_date: null, start_time: '07:30:00', end_time: '12:00:00',
      kind: 'montage', label: null,
    })
    expect(s.when).toBe(fmtDraftWhen(draft({ startDate: '2026-10-28', startTime: '07:30', endTime: '12:00' })))
    expect(s.when).toContain('07:30–12:00')
    expect(s.what).toBe('Montage')
  })

  it('mehrtägig ganztägig, «Sonstiges» mit Freitext', () => {
    const s = nextAppointmentSummary({
      start_date: '2026-10-27', end_date: '2026-10-31', start_time: null, end_time: null,
      kind: 'sonstiges', label: 'Gerüst stellen',
    })
    expect(s.when).toContain('–')
    expect(s.when).toContain('ganztägig')
    expect(s.what).toBe('Gerüst stellen')
  })
})

// WW-67: «Reparatur» am Projekt angekreuzt, beim Termin stand trotzdem «Montage».
describe('suggestAppointmentKind', () => {
  it('nimmt den Termin-Typ aus der Art der Arbeit', () => {
    expect(suggestAppointmentKind({ art_der_arbeit: ['Reparatur'] })).toBe('reparatur')
    expect(suggestAppointmentKind({ art_der_arbeit: ['Wartung'] })).toBe('service')
    expect(suggestAppointmentKind({ art_der_arbeit: ['Neumontage'] })).toBe('montage')
    expect(suggestAppointmentKind({ art_der_arbeit: ['Umbau'] })).toBe('montage')
    expect(suggestAppointmentKind({ art_der_arbeit: ['Demontage'] })).toBe('demontage')
    expect(suggestAppointmentKind({ art_der_arbeit: ['Wiedermontage'] })).toBe('wiedermontage')
  })

  it('bleibt ohne Projekt oder ohne Art der Arbeit bei «Montage»', () => {
    expect(suggestAppointmentKind(null)).toBe('montage')
    expect(suggestAppointmentKind(undefined)).toBe('montage')
    expect(suggestAppointmentKind({ art_der_arbeit: null })).toBe('montage')
    expect(suggestAppointmentKind({ art_der_arbeit: [] })).toBe('montage')
    expect(suggestAppointmentKind({ art_der_arbeit: ['Unbekannt'] })).toBe('montage')
  })

  it('schlägt beim Garantiefall «Garantie» vor, auch bei einer Reparatur', () => {
    expect(suggestAppointmentKind({ art_der_arbeit: ['Reparatur'], is_warranty: true })).toBe('garantie')
    expect(suggestAppointmentKind({ art_der_arbeit: null, is_warranty: true })).toBe('garantie')
  })

  it('geht mehrere Leistungsarten in Baustellen-Reihenfolge durch', () => {
    // Reihenfolge der Auswahl am Projekt spielt keine Rolle — es zählt der Ablauf.
    const p = { art_der_arbeit: ['Wiedermontage', 'Demontage'] }
    expect(suggestAppointmentKind(p, [])).toBe('demontage')
    expect(suggestAppointmentKind(p, ['demontage'])).toBe('wiedermontage')
    // Alles geplant: der letzte Schritt, nicht wieder von vorn.
    expect(suggestAppointmentKind(p, ['demontage', 'wiedermontage'])).toBe('wiedermontage')
  })

  it('lässt sich von Terminen anderer Typen nicht ablenken', () => {
    expect(suggestAppointmentKind({ art_der_arbeit: ['Reparatur'] }, ['aufmass', 'sonstiges'])).toBe('reparatur')
  })
})

// WW-72: drei Termine im Januar 2026 statt 2027 vergeben. Hinweis, keine Sperre.
describe('pastAppointmentHint', () => {
  const HEUTE = '2026-11-06'

  it('meldet einen Termin, der ganz in der Vergangenheit liegt — mit Datum', () => {
    const hint = pastAppointmentHint('2026-01-12', '', HEUTE)
    expect(hint).toContain('in der Vergangenheit')
    expect(hint).toContain('12.01.2026')
    expect(hint).toContain('Jahr prüfen')
  })

  it('zählt beim mehrtägigen Termin das Ende: vorbei ist er erst danach', () => {
    expect(pastAppointmentHint('2026-01-12', '2026-01-14', HEUTE)).toContain('in der Vergangenheit')
    // Begonnen, aber noch nicht fertig: laufender Einsatz, kein Tippfehler im Jahr.
    const laufend = pastAppointmentHint('2026-11-02', '2026-11-13', HEUTE)
    expect(laufend).toContain('bereits begonnen')
    expect(laufend).not.toContain('Jahr')
  })

  it('schweigt für heute, die Zukunft und ein leeres Datum', () => {
    expect(pastAppointmentHint(HEUTE, '', HEUTE)).toBeNull()
    expect(pastAppointmentHint('2027-01-12', '', HEUTE)).toBeNull()
    expect(pastAppointmentHint('', '', HEUTE)).toBeNull()
  })

  it('ignoriert ein Ende vor dem Start (das lehnt die Prüfung ohnehin ab)', () => {
    expect(pastAppointmentHint('2026-01-12', '2026-01-01', HEUTE)).toContain('in der Vergangenheit')
  })

  it('flackert nicht, solange das Jahr noch getippt wird', () => {
    // Der Browser meldet beim Tippen von «2027» erst 0002, 0020, 0202.
    for (const y of ['0002', '0020', '0202']) {
      expect(pastAppointmentHint(`${y}-01-12`, '', HEUTE)).toBeNull()
    }
  })
})

describe('draftDateChanged', () => {
  const saved = draft({ key: 'a', id: 'a', startDate: '2026-01-12', endDate: '' })

  it('ein neuer Termin hat immer ein frisch gesetztes Datum', () => {
    expect(draftDateChanged(draft({ id: null, startDate: '2026-01-12' }), [saved])).toBe(true)
  })

  it('ein unveränderter gespeicherter Termin nicht — auch wenn sich sonst etwas ändert', () => {
    expect(draftDateChanged({ ...saved }, [saved])).toBe(false)
    expect(draftDateChanged({ ...saved, monteurIds: ['s-1'], ownTeam: true }, [saved])).toBe(false)
  })

  it('Start oder Ende geändert zählt', () => {
    expect(draftDateChanged({ ...saved, startDate: '2026-01-13' }, [saved])).toBe(true)
    expect(draftDateChanged({ ...saved, endDate: '2026-01-14' }, [saved])).toBe(true)
  })
})
