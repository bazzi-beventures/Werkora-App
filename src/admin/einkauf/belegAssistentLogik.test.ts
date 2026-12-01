// @vitest-environment node
/**
 * Beleg-Assistent, reine Helfer — docs/specs/buchhaltungs-chat-bexio.md §5.
 */
import { describe, expect, it } from 'vitest'
import type { KreditorDetail, KreditorLine } from '../../api/kreditoren'
import {
  LEERE_REGEL, antwortText, betragText, herkunftLabel, regelEingabe, sperrGruende, zahlungswegLabel,
} from './belegAssistentLogik'
import { assistentAus, baueKreditorPatch, kopfAus, zeilenAus } from './kreditorenLogik'

describe('Beschriftungen', () => {
  it('Herkunft, Zahlungsweg, Betrag mit Geschäftsanteil', () => {
    expect(herkunftLabel('ki')).toBe('KI-Vorschlag')
    expect(herkunftLabel(null)).toBe('—')
    const wege = [{ wert: 'firmenkarte', label: 'Bezahlt mit der Firmenkarte' }]
    expect(zahlungswegLabel({ zahlungsweg: 'unklar', zahlungswege: wege })).toBe('noch offen')
    expect(zahlungswegLabel({ zahlungsweg: 'firmenkarte', zahlungswege: wege })).toBe('Bezahlt mit der Firmenkarte')
    expect(betragText({ net_amount: 89.9, buchungsbetrag: 44.95, anteil_prozent: 50 })).toBe('44.95 (50 % von 89.90)')
    expect(betragText({ net_amount: 1081.5, buchungsbetrag: 1081.5, anteil_prozent: null })).toMatch(/^1.081\.50$/)
  })

  it('Sperrgründe sind die sperrenden Prüfpunkte', () => {
    expect(sperrGruende(null)).toEqual([])
    expect(sperrGruende({ pruefung: [
      { code: 'konto_wahl_offen', text: 'Zeile 1: bitte wählen', sperrt: true },
      { code: 'aktivierung', text: 'Anschaffung?', sperrt: false },
    ] })).toEqual(['Zeile 1: bitte wählen'])
    expect(antwortText('  ')).toBeNull()
    expect(antwortText(' Kunde Müller ')).toBe('Kunde Müller')
  })
})

describe('Regel-Eingabe', () => {
  it('verlangt Lieferant und Konto, Anteil als Zahl', () => {
    expect(regelEingabe(LEERE_REGEL).fehler).toEqual(['Lieferant (Name oder UID) fehlt', 'Konto fehlt'])
    const { eingabe, fehler } = regelEingabe({ ...LEERE_REGEL, muster_name: ' Coop Pronto ', konto_no: '6200', anteil_prozent: '50 %' })
    expect(fehler).toEqual([])
    expect(eingabe).toMatchObject({ muster_name: 'Coop Pronto', konto_no: '6200', anteil_prozent: 50, zahlungsweg: null })
    expect(regelEingabe({ ...LEERE_REGEL, muster_uid: 'CHE-1', konto_no: '6200', anteil_prozent: '150' }).fehler)
      .toEqual(['Anteil: eine Zahl über 0 bis 100'])
  })
})

describe('Formular trägt die Felder des Assistenten zurück', () => {
  const zeile = (over: Partial<KreditorLine> = {}): KreditorLine => ({
    id: 'l1', pos: 1, text: 'Diesel', quantity: null, net_amount: 89.2, vat_rate: 8.1, account_no: '6200',
    project_id: null, project: null, bucket: 'gemeinkosten', ...over,
  })
  const bill = (lines: KreditorLine[]) => ({
    id: 'b1', supplier_id: null, bill_number: null, bill_date: null, due_date: null, currency: 'CHF',
    net_total: 89.2, vat_total: null, gross_total: 96.4, skonto_pct: null, skonto_until: null, is_credit_note: false,
    payment: null, payment_source: 'keine', supplier: null, mwst_saetze: [8.1], lines,
  }) as unknown as KreditorDetail

  it('ohne Assistent bleibt der PATCH wie bisher', () => {
    expect(assistentAus(zeile())).toBeUndefined()
    const b = bill([zeile()])
    const z = zeilenAus(b)
    z[0] = { ...z[0], account_no: '6100' }
    expect(baueKreditorPatch(b, kopfAus(b), z).patch.lines?.[0]).not.toHaveProperty('herkunft')
  })

  it('mit Assistent gehen Herkunft und Vorschlag mit — der Server entscheidet', () => {
    const b = bill([zeile({ herkunft: 'ki', vorschlag_konto: '6200', kandidaten: ['6100'], anteil_prozent: 50, regel_id: null })])
    const z = zeilenAus(b)
    z[0] = { ...z[0], account_no: '6100' }
    expect(baueKreditorPatch(b, kopfAus(b), z).patch.lines?.[0]).toMatchObject({
      account_no: '6100', herkunft: 'ki', vorschlag_konto: '6200', kandidaten: ['6100'], anteil_prozent: 50,
    })
  })
})
