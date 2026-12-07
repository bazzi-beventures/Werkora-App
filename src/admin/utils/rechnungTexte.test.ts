import { describe, expect, it } from 'vitest'
import { texteAenderbar } from './rechnungTexte'

describe('texteAenderbar', () => {
  it('erlaubt offene und ausstehende, unversendete Rechnungen', () => {
    expect(texteAenderbar({ status: 'ausstehend' })).toBe(true)
    expect(texteAenderbar({ status: 'offen', sent_at: null })).toBe(true)
  })

  it('sperrt Versendetes, Bezahltes, Archiviertes und Anzahlungen', () => {
    expect(texteAenderbar({ status: 'gesendet' })).toBe(false)
    expect(texteAenderbar({ status: 'bezahlt' })).toBe(false)
    expect(texteAenderbar({ status: 'archiviert' })).toBe(false)
    expect(texteAenderbar({ status: 'offen', sent_at: '2026-12-01' })).toBe(false)
    expect(texteAenderbar({ status: 'ausstehend', invoice_kind: 'anzahlung' })).toBe(false)
  })
})
