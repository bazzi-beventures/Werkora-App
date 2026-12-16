import { describe, it, expect } from 'vitest'
import { ERINNERUNG_RHYTHMEN, berichtHinweis, historieZeile, letztesVollbackupText, warteschlangenText } from './backupBericht'

// Datensicherung v3 §5.3: ein unvollständiges Backup darf nie still als «bereit»
// dastehen — der gelbe Hinweis nennt, wie viele Dateien fehlten.
describe('berichtHinweis', () => {
  it('schweigt, wenn alles enthalten ist', () => {
    expect(berichtHinweis({ document_count: 10, missing_count: 0, skipped_count: 0 })).toBeNull()
  })

  it('zählt fehlende gegen die geplanten Dateien', () => {
    expect(berichtHinweis({ document_count: 2137, missing_count: 3, skipped_count: 0 }))
      .toBe('3 von 2’140 Dateien fehlten. Die Sicherung ist nicht vollständig.')
  })

  it('nennt übersprungene getrennt', () => {
    expect(berichtHinweis({ document_count: 5, missing_count: 0, skipped_count: 1 }))
      .toBe('1 wurden übersprungen. Die Sicherung ist nicht vollständig.')
  })
})

describe('warteschlangenText', () => {
  it('unbekannt → nichts', () => {
    expect(warteschlangenText(null)).toBeNull()
  })

  it('vorne in der Schlange', () => {
    expect(warteschlangenText(0)).toMatch(/Als Nächstes dran/)
  })

  it('Einzahl und Mehrzahl', () => {
    expect(warteschlangenText(1)).toBe('1 Sicherung vor dir in der Warteschlange.')
    expect(warteschlangenText(2)).toBe('2 Sicherungen vor dir in der Warteschlange.')
  })
})

describe('historieZeile', () => {
  const basis = {
    id: 1, status: 'ready', scope: 'full', range_from: null, range_to: null, contents: ['documents'],
    created_at: '2026-12-14T09:00:00+00:00', ready_at: '2026-12-14T09:10:00+00:00',
    expires_at: '2026-12-17T09:10:00+00:00', first_download_at: null, document_count: 2140,
    total_bytes: 3 * 1024 * 1024, missing_count: 0, skipped_count: 0, duration_s: 600, error: null,
  }
  const jetzt = new Date('2026-12-16T08:00:00Z')

  it('zeigt Datum, Typ, Grösse und «bereit»', () => {
    expect(historieZeile(basis, jetzt)).toEqual({
      datum: '2026-12-14', typ: 'Voll', groesse: '2’140 Datei(en) · 3.0 MB', stand: 'bereit',
    })
  })

  it('unterscheidet abgeholt und ungeholt verfallen', () => {
    expect(historieZeile({ ...basis, first_download_at: '2026-12-14T10:00:00Z' }, jetzt).stand).toBe('abgeholt')
    expect(historieZeile(basis, new Date('2026-12-18T00:00:00Z')).stand).toBe('verfallen, nicht abgeholt')
  })

  it('nennt Teilbackup-Zeitraum und fehlende Dateien', () => {
    const z = historieZeile({ ...basis, scope: 'partial', range_from: '2026-10-01', range_to: '2026-12-01',
      missing_count: 3 }, jetzt)
    expect(z.typ).toBe('Teil 2026-10-01 bis 2026-12-01')
    expect(z.stand).toBe('bereit · 3 von 2’143 Dateien fehlten')
  })

  it('zeigt bei Fehlschlag keine Grösse', () => {
    expect(historieZeile({ ...basis, status: 'failed' }, jetzt)).toMatchObject({ stand: 'fehlgeschlagen', groesse: '' })
  })
})

describe('letztesVollbackupText', () => {
  it('zeigt das Datum des Abholens oder «noch nie»', () => {
    expect(letztesVollbackupText('2026-11-14T09:00:00+00:00')).toBe('Letztes heruntergeladenes Vollbackup: 14.11.2026')
    expect(letztesVollbackupText(null)).toBe('Letztes heruntergeladenes Vollbackup: noch nie')
  })

  it('bietet dieselben Rhythmen wie der Server an', () => {
    expect(ERINNERUNG_RHYTHMEN.map(r => r.monate)).toEqual([0, 1, 3, 6, 12])
  })
})
