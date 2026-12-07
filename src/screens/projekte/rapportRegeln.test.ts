// @vitest-environment node
import { describe, expect, it } from 'vitest'
import type { ProjectReport } from '../../api/chat'
import { rapportRechte, rapportSperrgrund, zeigeGesamtrapportKnopf } from './rapportRegeln'

// Welche Knöpfe eine Rapportzeile trägt und warum «Rapport erstellen» gesperrt ist —
// aus ProjekteScreen.tsx gezogen (tech-schulden-2026-12.md §6 Charge U Punkt 3).
// reportStatusLabel prüft ProjekteScreen.teilrapport.test.tsx.

function report(over: Partial<ProjectReport> = {}): ProjectReport {
  return {
    id: 1, report_date: '2026-12-01', description: null, created_by: null, is_own: true,
    invoice_id: null, signature_timestamp: null, is_partial: false, is_aggregate: false,
    merged_into_report_id: null, dissolved_at: null, pl_accepted_at: null,
    ...over,
  } as ProjectReport
}

describe('rapportRechte', () => {
  it('eigener, offener Rapport: löschen und unterschreiben, «Weiterer Einsatz» nur mit Feature', () => {
    expect(rapportRechte(report(), false)).toMatchObject({
      canDelete: true, canSign: true, canDissolve: false, canAddNext: false,
    })
    expect(rapportRechte(report(), true).canAddNext).toBe(true)
  })

  it('fremder Rapport: weder löschen noch unterschreiben, aber in die Serie aufnehmen', () => {
    expect(rapportRechte(report({ is_own: false }), true)).toMatchObject({
      canDelete: false, canSign: false, canAddNext: true,
    })
  })

  it('verrechnet: nur Unterschrift nachtragen, solange die Rechnung offen ist', () => {
    expect(rapportRechte(report({ invoice_id: 9, invoice_locked: false } as Partial<ProjectReport>), true))
      .toMatchObject({ canDelete: false, canSign: true, canAddNext: false })
    expect(rapportRechte(report({ invoice_id: 9, invoice_locked: true } as Partial<ProjectReport>), true).canSign)
      .toBe(false)
    // Alt-Server ohne invoice_locked: die Verknüpfung allein sperrt.
    expect(rapportRechte(report({ invoice_id: 9 }), true).canSign).toBe(false)
  })

  it('Teilrapport wird nicht einzeln unterschrieben; gebündelt ist gesperrt', () => {
    expect(rapportRechte(report({ is_partial: true }), true).canSign).toBe(false)
    expect(rapportRechte(report({ is_partial: true, merged_into_report_id: 7 }), true))
      .toMatchObject({ canDelete: false, canAddNext: false })
  })

  it('Gesamtrapport: unterschreibt auch der Kollege, auflösen nur der eigene', () => {
    const fremd = rapportRechte(report({ is_aggregate: true, is_own: false }), true)
    expect(fremd).toMatchObject({ canSign: true, canDissolve: false, canAddNext: false })
    expect(rapportRechte(report({ is_aggregate: true }), true).canDissolve).toBe(true)
    expect(rapportRechte(report({ is_aggregate: true, pl_accepted_at: 'x' }), true).canSign).toBe(false)
    expect(rapportRechte(report({ is_aggregate: true, dissolved_at: 'x' }), true))
      .toMatchObject({ canSign: false, canDissolve: false })
  })
})

describe('zeigeGesamtrapportKnopf', () => {
  it('ab einem freien Teilrapport oder zwei gewöhnlichen Rapporten', () => {
    expect(zeigeGesamtrapportKnopf([])).toBe(false)
    expect(zeigeGesamtrapportKnopf([{ is_partial: false }])).toBe(false)
    expect(zeigeGesamtrapportKnopf([{ is_partial: true }])).toBe(true)
    expect(zeigeGesamtrapportKnopf([{ is_partial: false }, { is_partial: false }])).toBe(true)
  })
})

describe('rapportSperrgrund', () => {
  const frei = { projektGesperrt: false, stempelBlocked: false, online: true, offlineWeg: false }

  it('das Projekt gewinnt vor dem Stempel, der Stempel vor dem Netz', () => {
    expect(rapportSperrgrund({ ...frei, projektGesperrt: true, stempelBlocked: true, online: false })).toBe('offerte')
    expect(rapportSperrgrund({ ...frei, stempelBlocked: true, online: false })).toBe('stempel')
    expect(rapportSperrgrund({ ...frei, online: false })).toBe('offline')
  })

  it('offline mit Formular ist kein Sperrgrund, online ohne Grund auch nicht', () => {
    expect(rapportSperrgrund({ ...frei, online: false, offlineWeg: true })).toBeNull()
    expect(rapportSperrgrund(frei)).toBeNull()
  })
})
