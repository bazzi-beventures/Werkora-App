/**
 * Reine Helfer des Buchhaltungsassistenten — docs/specs/buchhaltungs-chat-bexio.md §A4.
 */
import { describe, expect, it } from 'vitest'
import type { BelegKarte, BelegNachricht } from '../../api/buchhaltung'
import {
  aktiverBeleg, chatSpur, herkunftLabel, standLabel, wartet, wissenEingabe, zeilenBetrag,
} from './buchhaltungLogik'
import { fmtWaehrung } from '../utils/format'

function karte(over: Partial<BelegKarte> = {}): BelegKarte {
  return {
    id: 'b1', status: 'zu_pruefen', lese_status: 'gelesen', lese_fehler: null,
    erfasst_am: '2026-12-01T08:00:00Z', erfasst_von_name: 'Bea', file_name: 'q.jpg', mime_type: 'image/jpeg',
    lieferant: 'Coop Pronto', beleg_datum: '2026-12-01', waehrung: 'CHF', betrag: 96.4, netto: 89.2, mwst: 7.2,
    belegart: 'quittung', zahlungsweg: 'firmenkarte', zahlungsweg_label: 'Firmenkarte', beleg_nr: null,
    gebucht: false, gebucht_von_name: null, bexio_status: null, bexio_hinweis: null,
    zeilen: [], privatanteil: null, faden: [], offene_rueckfragen: [], pruefung: [],
    kontierung_hash: 'h1', buchbar: true,
    ...over,
  } as BelegKarte
}

function nachricht(id: string, zeit: string, over: Partial<BelegNachricht> = {}): BelegNachricht {
  return { id, rolle: 'nutzer', art: 'chat', text: 'x', daten: {}, autor_name: 'Bea', created_at: zeit, ...over } as BelegNachricht
}

describe('chatSpur', () => {
  it('mischt Belege und Gespräch ohne Beleg, älteste zuerst', () => {
    const spur = chatSpur(
      [karte({ id: 'b2', erfasst_am: '2026-12-01T10:00:00Z' }), karte({ id: 'b1', erfasst_am: '2026-12-01T08:00:00Z' })],
      [nachricht('n1', '2026-12-01T09:00:00Z')],
    )
    expect(spur.map(e => (e.typ === 'beleg' ? e.karte.id : e.nachricht.id))).toEqual(['b1', 'n1', 'b2'])
  })
})

describe('aktiverBeleg', () => {
  const belege = [
    karte({ id: 'alt', erfasst_am: '2026-12-01T08:00:00Z' }),
    karte({ id: 'neu', erfasst_am: '2026-12-01T09:00:00Z' }),
    karte({ id: 'fertig', erfasst_am: '2026-12-01T10:00:00Z', gebucht: true }),
  ]
  it('nimmt den gewählten offenen Beleg', () => {
    expect(aktiverBeleg(belege, 'alt')?.id).toBe('alt')
  })
  it('fällt bei gebuchtem oder unbekanntem auf den jüngsten offenen zurück', () => {
    expect(aktiverBeleg(belege, 'fertig')?.id).toBe('neu')
    expect(aktiverBeleg(belege, null)?.id).toBe('neu')
  })
  it('ohne offene Belege: kein Ziel (Chat ohne Beleg)', () => {
    expect(aktiverBeleg([karte({ gebucht: true })], null)).toBeNull()
  })
})

describe('wartet', () => {
  it('lädt nach, solange gelesen wird oder bexio noch nicht geantwortet hat', () => {
    expect(wartet([karte({ lese_status: 'laeuft' })])).toBe(true)
    expect(wartet([karte({ status: 'uebergeben', bexio_status: null })])).toBe(true)
    expect(wartet([karte({ status: 'uebergeben', bexio_status: 'ausgabe' })])).toBe(false)
    expect(wartet([karte()])).toBe(false)
  })
})

describe('Beschriftungen', () => {
  it('Stand der Karte', () => {
    expect(standLabel(karte({ lese_status: 'laeuft' }))).toBe('wird gelesen…')
    expect(standLabel(karte({ status: 'uebergeben' }))).toBe('unterwegs zu bexio')
    expect(standLabel(karte({ bexio_status: 'posteingang', gebucht: true }))).toBe('Im bexio-Posteingang')
    expect(standLabel(karte({ gebucht: true }))).toBe('gebucht')
    expect(standLabel(karte())).toBe('zu buchen')
  })
  it('Herkunft und Beträge', () => {
    expect(herkunftLabel('verlauf')).toBe('wie zuletzt')
    expect(herkunftLabel(null)).toBe('')
    expect(fmtWaehrung(null)).toBe('—')
    expect(fmtWaehrung(12.5)).toMatch(/^CHF 12[.,]50$/)
    expect(zeilenBetrag({ net_amount: 89.2, buchungsbetrag: 44.6, anteil_prozent: 50 })).toMatch(/^44[.,]60 \(50 % von 89[.,]20\)$/)
  })
})

describe('wissenEingabe', () => {
  it('verlangt einen Satz oder einen Lieferanten', () => {
    expect(wissenEingabe({ text: ' ', muster_name: '', konto_no: '6200', zahlungsweg: '' }).fehler).toBeTruthy()
  })
  it('leere Felder werden null, Text getrimmt', () => {
    expect(wissenEingabe({ text: ' Tanken auf 6200 ', muster_name: '', konto_no: '6200', zahlungsweg: '' })).toEqual({
      eingabe: { text: 'Tanken auf 6200', muster_name: null, konto_no: '6200', zahlungsweg: null },
      fehler: null,
    })
  })
})
