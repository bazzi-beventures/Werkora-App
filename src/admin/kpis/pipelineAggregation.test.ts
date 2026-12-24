// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { aggregatePipeline, leiterName, OHNE_PL, pipelineStufen, MIN_ENTSCHIEDEN } from './pipelineAggregation'
import type { PipelineFilter } from './pipelineAggregation'
import type { PipelineProjektRow } from './types'

const ALLE: PipelineFilter = { from: null, to: null, projektleiter: null, search: '' }

function row(overrides: Partial<PipelineProjektRow> = {}): PipelineProjektRow {
  return {
    project_id: 'p-1',
    projekt_nummer: '2600100',
    projekt_name: 'Projekt A',
    projekt_status: 'offen',
    is_closed: false,
    kunde_name: 'Kunde AG',
    customer_id: 'c-1',
    projektleiter_id: 's-1',
    projektleiter_name: 'Hans Muster',
    offerten: [],
    rapporte: [],
    rechnungen: [],
    ...overrides,
  }
}

const stufen = (rows: PipelineProjektRow[], filter: PipelineFilter) => {
  const { perLeiter, entschieden } = aggregatePipeline(rows, filter)
  return pipelineStufen(perLeiter, entschieden)
}

const offerte = (status: string, betrag = 100, datum = '2026-05-01') => ({ status, betrag, datum })
const rechnung = (over: Partial<PipelineProjektRow['rechnungen'][number]> = {}) => ({
  status: 'gesendet',
  betrag: 500,
  gesendet_am: '2026-06-02',
  bezahlt_am: null,
  bezahlt_betrag: 0,
  ...over,
})

describe('leiterName', () => {
  it('fällt ohne Namen auf den Sammel-Eintrag zurück', () => {
    expect(leiterName(row({ projektleiter_name: null }))).toBe(OHNE_PL)
    expect(leiterName(row({ projektleiter_name: '  ' }))).toBe(OHNE_PL)
    expect(leiterName(row())).toBe('Hans Muster')
  })
})

describe('aggregatePipeline — Gruppierung', () => {
  it('gruppiert Projekte nach Projektleiter', () => {
    const rows = [
      row({ offerten: [offerte('gesendet')] }),
      row({ projekt_name: 'Projekt B', offerten: [offerte('entwurf')] }),
      row({ projekt_name: 'Projekt C', projektleiter_name: 'Vera Beispiel', offerten: [offerte('akzeptiert')] }),
    ]
    const { perLeiter } = aggregatePipeline(rows, ALLE)
    expect(perLeiter).toHaveLength(2)
    const hans = perLeiter.find((l) => l.projektleiter === 'Hans Muster')!
    expect(hans.projekte).toBe(2)
    // Nur die versendete zählt als offen, der Entwurf steht separat
    expect(hans.offertenOffen).toBe(1)
    expect(hans.offertenEntwurf).toBe(1)
  })

  it('zählt akzeptierte Offerten mit Betrag', () => {
    const rows = [row({ offerten: [offerte('akzeptiert', 1081), offerte('gesendet', 500)] })]
    const { perLeiter, perProjekt } = aggregatePipeline(rows, ALLE)
    expect(perLeiter[0].offertenAkzeptiert).toBe(1)
    expect(perLeiter[0].offertenAkzeptiertChf).toBe(1081)
    expect(perLeiter[0].offertenOffenChf).toBe(500)
    // Pro Projekt: Offertenbetrag = Summe der offenen (versendeten) Offerten
    expect(perProjekt[0].offertenOffenChf).toBe(500)
  })

  it('offen = versendet minus angenommen/abgelehnt; Entwürfe zählen nicht mit', () => {
    const rows = [row({
      offerten: [
        offerte('gesendet', 300),
        offerte('akzeptiert', 1000),
        offerte('abgelehnt', 700),
        offerte('entwurf', 5000),
      ],
    })]
    const { perLeiter, perProjekt } = aggregatePipeline(rows, ALLE)
    expect(perLeiter[0].offertenOffen).toBe(1)
    expect(perLeiter[0].offertenOffenChf).toBe(300)
    expect(perLeiter[0].offertenEntwurf).toBe(1)
    expect(perLeiter[0].offertenAkzeptiertChf).toBe(1000)
    expect(perProjekt[0].offertenOffenChf).toBe(300)
  })

  it('angenommen, nicht fakturiert: nur akzeptierte Offerten auf Projekten ohne versendete Rechnung', () => {
    const rows = [
      // angenommen, noch keine Rechnung -> zählt
      row({ projekt_name: 'A', offerten: [offerte('akzeptiert', 1000), offerte('gesendet', 50)] }),
      // angenommen, Rechnung erstellt aber nicht versendet -> zählt
      row({ projekt_name: 'B', offerten: [offerte('akzeptiert', 400)], rechnungen: [rechnung({ status: 'ausstehend', gesendet_am: null })] }),
      // angenommen und fakturiert -> zählt nicht
      row({ projekt_name: 'C', offerten: [offerte('akzeptiert', 2000)], rechnungen: [rechnung()] }),
      // Rechnung ohne Offerte -> zählt nicht
      row({ projekt_name: 'D', rechnungen: [rechnung()] }),
    ]
    const { perLeiter } = aggregatePipeline(rows, ALLE)
    expect(perLeiter[0].offertenAkzeptiert).toBe(3)
    expect(perLeiter[0].offertenNichtFakturiert).toBe(2)
    expect(perLeiter[0].offertenNichtFakturiertChf).toBe(1400)
  })

  it('angenommen, nicht fakturiert: Rechnung ausserhalb des Zeitraums gilt trotzdem als fakturiert', () => {
    const rows = [row({
      offerten: [offerte('akzeptiert', 1000, '2026-05-10')],
      rechnungen: [rechnung({ gesendet_am: '2026-06-15' })],
    })]
    const mai = { ...ALLE, from: '2026-05-01', to: '2026-05-31' }
    const { perLeiter } = aggregatePipeline(rows, mai)
    expect(perLeiter[0].offertenAkzeptiert).toBe(1)
    expect(perLeiter[0].offertenNichtFakturiert).toBe(0)
  })

  it('angenommen, nicht fakturiert: eine versendete Anzahlung wird abgezogen, macht aber nicht fakturiert', () => {
    // Spiegel von test_pipeline_anzahlung_wird_vom_auftrag_abgezogen (Python).
    const anz = rechnung({ betrag: 3000, anzahlung: true })
    const schluss = rechnung({ betrag: 7000, gesendet_am: '2026-06-20' })
    const nurAnz = aggregatePipeline([row({ offerten: [offerte('akzeptiert', 10000)], rechnungen: [anz] })], ALLE)
    expect(nurAnz.perLeiter[0].offertenNichtFakturiert).toBe(1)
    expect(nurAnz.perLeiter[0].offertenNichtFakturiertChf).toBe(7000)
    expect(nurAnz.perLeiter[0].rechnungenOffenChf).toBe(3000)

    // Schlussrechnung noch nicht versendet: Rest bleibt Auftrag
    const entwurf = rechnung({ betrag: 7000, status: 'ausstehend', gesendet_am: null })
    const mitEntwurf = aggregatePipeline([row({ offerten: [offerte('akzeptiert', 10000)], rechnungen: [anz, entwurf] })], ALLE)
    expect(mitEntwurf.perLeiter[0].offertenNichtFakturiertChf).toBe(7000)

    const beide = aggregatePipeline([row({ offerten: [offerte('akzeptiert', 10000)], rechnungen: [anz, schluss] })], ALLE)
    expect(beide.perLeiter[0].offertenNichtFakturiertChf).toBe(0)
    expect(beide.perLeiter[0].rechnungenOffenChf).toBe(10000)

    // Anzahlung über dem Auftrag: nie unter 0
    const gross = rechnung({ betrag: 12000, anzahlung: true })
    const ueber = aggregatePipeline([row({ offerten: [offerte('akzeptiert', 10000)], rechnungen: [gross] })], ALLE)
    expect(ueber.perLeiter[0].offertenNichtFakturiertChf).toBe(0)
  })

  it('zählt Projekte mit Rapport nur einmal, Rapporte aber alle', () => {
    const rows = [
      row({ rapporte: ['2026-05-03', '2026-05-04'] }),
      row({ projekt_name: 'Projekt B', offerten: [offerte('gesendet')] }),
    ]
    const { perLeiter } = aggregatePipeline(rows, ALLE)
    expect(perLeiter[0].projekteMitRapport).toBe(1)
    expect(perLeiter[0].rapporte).toBe(2)
  })

  it('summiert Rechnungen versendet/bezahlt über Projekte hinweg (Backend liefert max. 1 Rechnung pro Projekt)', () => {
    const rows = [
      row({ rechnungen: [rechnung()] }),
      row({
        projekt_name: 'Projekt B',
        rechnungen: [rechnung({ status: 'bezahlt', bezahlt_am: '2026-06-20', bezahlt_betrag: 480 })],
      }),
    ]
    const { perLeiter } = aggregatePipeline(rows, ALLE)
    expect(perLeiter[0].rechnungenVersendet).toBe(2)
    expect(perLeiter[0].rechnungenChf).toBe(1000)
    expect(perLeiter[0].rechnungenBezahlt).toBe(1)
    expect(perLeiter[0].bezahltChf).toBe(480)
  })

  it('ausstehende Rechnung (kein gesendet_am) zählt nicht als versendet', () => {
    const rows = [row({ rechnungen: [rechnung({ status: 'ausstehend', gesendet_am: null })] })]
    const { perLeiter } = aggregatePipeline(rows, ALLE)
    expect(perLeiter[0].rechnungenVersendet).toBe(0)
  })
})

describe('aggregatePipeline — Datumsfilter', () => {
  it('filtert jedes Ereignis auf sein eigenes Datum', () => {
    const rows = [row({
      offerten: [offerte('akzeptiert', 100, '2026-04-30'), offerte('akzeptiert', 200, '2026-05-10')],
      rapporte: ['2026-04-01', '2026-05-15'],
      rechnungen: [rechnung({ gesendet_am: '2026-05-20', bezahlt_am: '2026-06-05', bezahlt_betrag: 500, status: 'bezahlt' })],
    })]
    const mai = { ...ALLE, from: '2026-05-01', to: '2026-05-31' }
    const { perLeiter } = aggregatePipeline(rows, mai)
    expect(perLeiter[0].offertenAkzeptiert).toBe(1)
    expect(perLeiter[0].offertenAkzeptiertChf).toBe(200)
    expect(perLeiter[0].rapporte).toBe(1)
    expect(perLeiter[0].rechnungenVersendet).toBe(1)
    // Zahlung liegt im Juni -> zählt im Mai nicht
    expect(perLeiter[0].rechnungenBezahlt).toBe(0)
  })

  it('Jahreswechsel: offener Bestand bleibt unter «Dieses Jahr» vollständig stehen', () => {
    const rows = [
      row({ projekt_name: 'Offerte', offerten: [offerte('gesendet', 5000, '2025-11-01'), offerte('entwurf', 10, '2025-11-01')] }),
      row({ projekt_name: 'Auftrag', offerten: [offerte('akzeptiert', 2000, '2026-10-01')] }),
      row({ projekt_name: 'Unbezahlt', is_closed: true, offerten: [offerte('akzeptiert', 900, '2026-10-01')], rechnungen: [rechnung({ betrag: 900, gesendet_am: '2026-12-20' })] }),
      row({ projekt_name: 'Erledigt', is_closed: true, rechnungen: [rechnung({ status: 'bezahlt', betrag: 300, bezahlt_am: '2026-12-22', bezahlt_betrag: 300 })] }),
      row({ projekt_name: 'Historie', is_closed: true, rechnungen: [rechnung({ status: 'bezahlt', bezahlt_am: '2026-06-20', bezahlt_betrag: 500 })],
        offerten: Array.from({ length: 10 }, (_, i) => offerte(i < 6 ? 'akzeptiert' : 'abgelehnt', 1000)) }),
    ]
    const januar = aggregatePipeline(rows, { ...ALLE, from: '2027-01-01' })
    const alles = aggregatePipeline(rows, ALLE)
    const s = pipelineStufen(januar.perLeiter, januar.entschieden)
    expect(s).toMatchObject({ beimKundenChf: 5000, auftragChf: 2000, fakturiertOffenChf: 900, bezahltChf: 0 })
    // Nur «Bezahlt» hängt am Zeitraum, auch die Annahmequote nicht.
    const { bezahlt: _a, bezahltChf: _b, ...bestandAlles } = pipelineStufen(alles.perLeiter, alles.entschieden)
    expect(s).toMatchObject(bestandAlles)
    expect(januar.perLeiter[0].offertenEntwurf).toBe(1)
    // Geschlossen, aber unbezahlt: bleibt samt Rechnung im Detail sichtbar.
    expect(januar.perProjekt.map((p) => p.projektName)).toEqual(['Offerte', 'Auftrag', 'Unbezahlt'])
    expect(januar.perProjekt[1].offertenDetail).toHaveLength(1)
    expect(januar.perProjekt[2].rechnungenDetail).toHaveLength(1)
  })

  it('lässt GESCHLOSSENE Projekte ohne Ereignis im Zeitraum und ohne Bestand ganz weg', () => {
    const rows = [
      row({ projekt_name: 'Projekt A', is_closed: true, offerten: [offerte('abgelehnt', 100, '2026-01-01')] }),
      row({ projekt_name: 'Projekt B', is_closed: true, offerten: [offerte('abgelehnt', 100, '2026-05-05')] }),
    ]
    const mai = { ...ALLE, from: '2026-05-01', to: '2026-05-31' }
    const { perLeiter, perProjekt } = aggregatePipeline(rows, mai)
    expect(perProjekt).toHaveLength(1)
    expect(perProjekt[0].projektName).toBe('Projekt B')
    expect(perLeiter[0].projekte).toBe(1)
  })

  it('behält OFFENE Projekte auch ohne Ereignis im Zeitraum (Funnel-Start)', () => {
    const rows = [
      row({ projekt_name: 'Offen ohne 2026-Aktivität', is_closed: false, offerten: [offerte('abgelehnt', 100, '2025-11-01')] }),
    ]
    const mai = { ...ALLE, from: '2026-05-01', to: '2026-05-31' }
    const { perLeiter, perProjekt } = aggregatePipeline(rows, mai)
    expect(perProjekt).toHaveLength(1)
    expect(perProjekt[0].offertenOffen).toBe(0)
    expect(perLeiter[0].projekte).toBe(1)
    expect(perLeiter[0].offertenOffen).toBe(0)
  })

  it('ohne Datumsfilter bleiben auch Projekte ohne datierbare Ereignisse drin', () => {
    const rows = [row({ rechnungen: [rechnung({ status: 'ausstehend', gesendet_am: null })] })]
    const { perProjekt } = aggregatePipeline(rows, ALLE)
    expect(perProjekt).toHaveLength(1)
  })
})

describe('aggregatePipeline — Drill-down-Detail', () => {
  it('liefert die im Zeitraum liegenden Ereignisse plus Gesamtzahl fürs Projekt', () => {
    const rows = [row({
      offerten: [offerte('abgelehnt', 100, '2026-04-30'), offerte('akzeptiert', 200, '2026-05-10')],
      rapporte: ['2026-04-01', '2026-05-15', null],
      rechnungen: [rechnung({ gesendet_am: '2026-05-20', bezahlt_am: null })],
    })]
    const mai = { ...ALLE, from: '2026-05-01', to: '2026-05-31' }
    const { perProjekt } = aggregatePipeline(rows, mai)
    const p = perProjekt[0]
    // nur die Mai-Ereignisse im Detail
    expect(p.offertenDetail.map((o) => o.datum)).toEqual(['2026-05-10'])
    expect(p.rapporteDetail).toEqual(['2026-05-15'])
    expect(p.rechnungenDetail).toHaveLength(1)
    // Gesamtzahlen fürs "+N ausserhalb"-Label (null-Rapport zählt nicht mit)
    expect(p.offertenGesamt).toBe(2)
    expect(p.rapporteGesamt).toBe(2)
    expect(p.rechnungenGesamt).toBe(1)
    expect(p.projektStatus).toBe('offen')
    expect(p.isClosed).toBe(false)
  })

  it('ohne Datumsfilter enthält das Detail alle Ereignisse', () => {
    const rows = [row({ offerten: [offerte('gesendet'), offerte('akzeptiert')] })]
    const { perProjekt } = aggregatePipeline(rows, ALLE)
    expect(perProjekt[0].offertenDetail).toHaveLength(2)
    expect(perProjekt[0].offertenGesamt).toBe(2)
  })
})

describe('aggregatePipeline — Projektleiter-/Suchfilter', () => {
  const rows = [
    row({ offerten: [offerte('gesendet')] }),
    row({
      projekt_name: 'Storenmontage Müller',
      projekt_nummer: '2600200',
      kunde_name: 'Müller GmbH',
      projektleiter_name: null,
      offerten: [offerte('akzeptiert')],
    }),
  ]

  it('filtert auf ausgewählte Projektleiter inkl. Ohne-PL-Sammel', () => {
    const { perLeiter } = aggregatePipeline(rows, { ...ALLE, projektleiter: new Set([OHNE_PL]) })
    expect(perLeiter).toHaveLength(1)
    expect(perLeiter[0].projektleiter).toBe(OHNE_PL)
  })

  it('sucht in Projektname, Nummer und Kunde', () => {
    expect(aggregatePipeline(rows, { ...ALLE, search: 'müller gmbh' }).perProjekt).toHaveLength(1)
    expect(aggregatePipeline(rows, { ...ALLE, search: '2600200' }).perProjekt).toHaveLength(1)
    expect(aggregatePipeline(rows, { ...ALLE, search: 'projekt a' }).perProjekt).toHaveLength(1)
    expect(aggregatePipeline(rows, { ...ALLE, search: 'xyz' }).perProjekt).toHaveLength(0)
  })
})

describe('pipelineStufen — Cashflow ohne Überschneidung', () => {
  // 10 entschiedene Offerten: 6 angenommen à 1000, 4 abgelehnt à 1000 -> Quote 60 %
  const entschieden = [
    ...Array.from({ length: 6 }, () => offerte('akzeptiert', 1000)),
    ...Array.from({ length: 4 }, () => offerte('abgelehnt', 1000)),
  ]

  it('verteilt jeden Franken auf genau eine Stufe', () => {
    const rows = [
      row({ projekt_name: 'Offen', offerten: [offerte('gesendet', 5000)] }),
      row({ projekt_name: 'Auftrag', offerten: [offerte('akzeptiert', 2000)] }),
      row({ projekt_name: 'Fakturiert', offerten: [offerte('akzeptiert', 3000)], rechnungen: [rechnung({ betrag: 3000 })] }),
      row({
        projekt_name: 'Bezahlt',
        offerten: [offerte('akzeptiert', 700)],
        rechnungen: [rechnung({ status: 'bezahlt', betrag: 700, bezahlt_am: '2026-06-20', bezahlt_betrag: 700 })],
      }),
    ]
    const s = stufen(rows, ALLE)
    expect(s.beimKundenChf).toBe(5000)
    expect(s.auftragChf).toBe(2000)
    expect(s.fakturiertOffenChf).toBe(3000)
    expect(s.bezahltChf).toBe(700)
    expect(s.gesichertChf).toBe(5000) // Auftrag + fakturiert offen
  })

  it('gewichtet offene Offerten mit der Annahmequote nach Betrag', () => {
    const rows = [
      row({ projekt_name: 'Historie', offerten: entschieden }),
      row({ projekt_name: 'Offen', offerten: [offerte('gesendet', 10000)] }),
    ]
    const s = stufen(rows, ALLE)
    expect(s.entschieden).toBe(10)
    expect(s.annahmequote).toBeCloseTo(0.6)
    expect(s.beimKundenErwartetChf).toBeCloseTo(6000)
    // Historie-Projekt: 6000 angenommen ohne Rechnung -> Auftrag
    expect(s.nochZuErwartenChf).toBeCloseTo(6000 + 6000)
  })

  it('Quote nach Betrag, nicht nach Anzahl', () => {
    const rows = [row({
      offerten: [
        ...Array.from({ length: 9 }, () => offerte('akzeptiert', 100)),
        offerte('abgelehnt', 2700),
      ],
    })]
    const s = stufen(rows, ALLE)
    expect(s.annahmequote).toBeCloseTo(900 / 3600)
  })

  it(`ohne ${MIN_ENTSCHIEDEN} entschiedene Offerten keine Quote und keine Schätzung`, () => {
    const rows = [row({ offerten: [offerte('akzeptiert', 1000), offerte('abgelehnt', 1000), offerte('gesendet', 5000)] })]
    const s = stufen(rows, ALLE)
    expect(s.entschieden).toBe(2)
    expect(s.annahmequote).toBeNull()
    expect(s.beimKundenErwartetChf).toBeNull()
    expect(s.nochZuErwartenChf).toBe(s.gesichertChf)
  })

  it('offene Rechnung = versendet, nicht bezahlt', () => {
    const rows = [
      row({ projekt_name: 'A', rechnungen: [rechnung({ betrag: 400 })] }),
      row({ projekt_name: 'B', rechnungen: [rechnung({ status: 'bezahlt', betrag: 900, bezahlt_am: '2026-06-10', bezahlt_betrag: 900 })] }),
      row({ projekt_name: 'C', rechnungen: [rechnung({ status: 'ausstehend', gesendet_am: null, betrag: 1500 })] }),
    ]
    const { perLeiter } = aggregatePipeline(rows, ALLE)
    expect(perLeiter[0].rechnungenOffen).toBe(1)
    expect(perLeiter[0].rechnungenOffenChf).toBe(400)
  })
})
