// Reine Hilfen zu Betriebsmaterial (docs/specs/indirect-materials.md §6, §14.2).
import { describe, expect, it } from 'vitest'
import type { ImFahrzeug, ImPerson, ImStammsatz } from '../../api/admin/indirectMaterials'
import {
  LEERER_FILTER, faelligkeit, grundAutomatisch, filtereFahrzeuge, filtereWerkzeug, menge, ortAusWert, ortGruppen,
  ortWert, standortText,
} from './imModell'
import { imUmleitung, parseStammSprung, parseVorgangSprung } from './imSprung'

function stueck(teil: Partial<ImStammsatz> = {}): ImStammsatz {
  return {
    id: 'm-1', bezeichnung: 'Bohrhammer', kategorie: 'Elektrowerkzeug', fuehrung: 'einzeln',
    inventar_nr: 'W-001', seriennummer: 'SN42', hersteller: 'Hilti', typ: 'TE 30', anschaffung_am: null,
    anschaffungswert: null, naechste_pruefung_am: null, zustand: 'ok', is_active: true,
    ausgeschieden_am: null, ausscheide_grund: null, notiz: null, image_url: null,
    orte: [{ ort_art: 'fahrzeug', ort_id: 'v-1', ort_name: 'Bus 3', menge: 1 }], menge_gesamt: 1,
    ...teil,
  }
}

function fahrzeug(teil: Partial<ImFahrzeug> = {}): ImFahrzeug {
  return {
    id: 'v-1', name: 'Bus 3', kennzeichen: 'LU 1', marke_modell: null, art: 'lieferwagen',
    staff_id: 's-1', staff_name: 'Marco', is_active: true, mfk_faellig_am: null,
    service_faellig_am: null, notiz: null, image_url: null, positionen: 2, ...teil,
  }
}

const PERSONEN: ImPerson[] = [
  { id: 's-1', name: 'Marco', is_active: true, kann_bestaetigen: true },
  { id: 's-2', name: 'Alt', is_active: false, kann_bestaetigen: false },
]

describe('Orte', () => {
  it('kodiert und liest Orte für ein select', () => {
    expect(ortWert('magazin', null)).toBe('magazin')
    expect(ortWert('fahrzeug', 'v-1')).toBe('fahrzeug:v-1')
    expect(ortAusWert('person:s-1')).toEqual({ art: 'person', id: 's-1' })
    expect(ortAusWert('fahrzeug:')).toEqual({ art: 'magazin', id: null })
    expect(ortAusWert('quatsch')).toEqual({ art: 'magazin', id: null })
  })

  it('bietet Magazin, aktive Fahrzeuge und aktive Personen an, den gewählten Ort immer', () => {
    const fz = [fahrzeug(), fahrzeug({ id: 'v-2', name: 'Alt-Bus', kennzeichen: null, is_active: false })]
    const g = ortGruppen(fz, PERSONEN)
    expect(g.map(x => x.label)).toEqual(['', 'Fahrzeuge', 'Personen'])
    expect(g[1].optionen).toEqual([{ wert: 'fahrzeug:v-1', label: 'Bus 3 (LU 1)' }])
    expect(g[2].optionen.map(o => o.label)).toEqual(['Marco'])
    const mitAltem = ortGruppen(fz, PERSONEN, 'person:s-2')
    expect(mitAltem[2].optionen.map(o => o.label)).toEqual(['Marco', 'Alt'])
  })
})

describe('Standort-Spalte', () => {
  it('zeigt beim Einzelstück den Ort, beim Mengenartikel die Verteilung', () => {
    expect(standortText(stueck())).toBe('Bus 3')
    expect(standortText(stueck({
      fuehrung: 'menge',
      orte: [
        { ort_art: 'magazin', ort_id: null, ort_name: 'Magazin', menge: 1 },
        { ort_art: 'fahrzeug', ort_id: 'v-1', ort_name: 'Bus 3', menge: 2.5 },
      ],
    }))).toBe('1 Magazin · 2.5 Bus 3')
    expect(standortText(stueck({ orte: [] }))).toBe('—')
    expect(standortText(stueck({ is_active: false, ausscheide_grund: 'gestohlen', orte: [] }))).toBe('Ausgeschieden (Gestohlen)')
  })

  it('schreibt Mengen ohne überflüssige Nachkommastellen', () => {
    expect(menge(3)).toBe('3')
    expect(menge(2.5)).toBe('2.5')
    expect(menge(0.125)).toBe('0.13')
  })
})

describe('Filter', () => {
  const liste = [
    stueck(),
    stueck({ id: 'm-2', bezeichnung: 'Leiter', kategorie: 'Leiter/Gerüst', seriennummer: null, inventar_nr: null,
      fuehrung: 'menge', zustand: null, orte: [{ ort_art: 'magazin', ort_id: null, ort_name: 'Magazin', menge: 4 }] }),
    stueck({ id: 'm-3', bezeichnung: 'Laser', zustand: 'defekt', is_active: false, orte: [] }),
  ]

  it('blendet Ausgeschiedenes standardmässig aus', () => {
    expect(filtereWerkzeug(liste, LEERER_FILTER).map(s => s.id)).toEqual(['m-1', 'm-2'])
    expect(filtereWerkzeug(liste, { ...LEERER_FILTER, status: 'ausgeschieden' }).map(s => s.id)).toEqual(['m-3'])
  })

  it('sucht in Bezeichnung, Inventar- und Seriennummer', () => {
    expect(filtereWerkzeug(liste, { ...LEERER_FILTER, suche: 'sn42' }).map(s => s.id)).toEqual(['m-1'])
    expect(filtereWerkzeug(liste, { ...LEERER_FILTER, suche: 'w-001' }).map(s => s.id)).toEqual(['m-1'])
  })

  it('filtert nach Standort, Kategorie und Zustand', () => {
    expect(filtereWerkzeug(liste, { ...LEERER_FILTER, standort: 'magazin' }).map(s => s.id)).toEqual(['m-2'])
    expect(filtereWerkzeug(liste, { ...LEERER_FILTER, kategorie: 'Elektrowerkzeug' }).map(s => s.id)).toEqual(['m-1'])
    expect(filtereWerkzeug(liste, { ...LEERER_FILTER, status: 'alle', zustand: 'defekt' }).map(s => s.id)).toEqual(['m-3'])
  })

  it('kennt bei Fahrzeugen «ohne Person» und «inaktiv»', () => {
    const fz = [fahrzeug(), fahrzeug({ id: 'v-2', staff_id: null, staff_name: null }), fahrzeug({ id: 'v-3', is_active: false })]
    expect(filtereFahrzeuge(fz, 'aktiv', '').map(v => v.id)).toEqual(['v-1', 'v-2'])
    expect(filtereFahrzeuge(fz, 'ohne_person', '').map(v => v.id)).toEqual(['v-2'])
    expect(filtereFahrzeuge(fz, 'inaktiv', '').map(v => v.id)).toEqual(['v-3'])
    expect(filtereFahrzeuge(fz, 'alle', 'marco').map(v => v.id)).toEqual(['v-1', 'v-3'])
  })
})

describe('Fälligkeit, Sprung, Buchungsgrund', () => {
  it('markiert ein vergangenes Datum', () => {
    expect(faelligkeit('2026-12-01', '2026-12-09')).toEqual({ text: '01.12.2026', vorbei: true })
    expect(faelligkeit('2027-03-12', '2026-12-09')).toEqual({ text: '12.03.2027', vorbei: false })
    expect(faelligkeit(null, '2026-12-09')).toBeNull()
  })

  it('liest die Sprünge in die Stammdaten', () => {
    expect(parseStammSprung('werkzeug')).toEqual({ ansicht: 'werkzeug' })
    expect(parseStammSprung('werkzeug:m-1')).toEqual({ ansicht: 'werkzeug', materialId: 'm-1' })
    expect(parseStammSprung('werkzeug:person:s-1')).toEqual({ ansicht: 'werkzeug', standort: 'person:s-1' })
    expect(parseStammSprung('werkzeug:person:')).toEqual({ ansicht: 'werkzeug' })
    expect(parseStammSprung('fahrzeuge')).toEqual({ ansicht: 'fahrzeuge' })
    expect(parseStammSprung('fahrzeuge:v-1')).toEqual({ ansicht: 'fahrzeuge', fahrzeugId: 'v-1' })
    expect(parseStammSprung('lager')).toBeNull()
    expect(parseStammSprung('inventur:c-1')).toBeNull()
  })

  it('liest die Sprünge in die Vorgänge', () => {
    expect(parseVorgangSprung('meldungen')).toEqual({ reiter: 'meldungen' })
    expect(parseVorgangSprung('termine')).toEqual({ reiter: 'termine' })
    expect(parseVorgangSprung('uebergaben:fahrzeug:v-1')).toEqual({ reiter: 'uebergaben', fahrzeugId: 'v-1' })
    expect(parseVorgangSprung('')).toEqual({ reiter: 'uebergaben' })
    expect(parseVorgangSprung('quatsch')).toEqual({ reiter: 'uebergaben' })
  })

  it('leitet die alten Ziele «indirect:…» um', () => {
    expect(imUmleitung('indirect')).toEqual({ screen: 'materials', detail: 'werkzeug' })
    expect(imUmleitung('indirect:fahrzeuge')).toEqual({ screen: 'materials', detail: 'fahrzeuge' })
    expect(imUmleitung('indirect:fahrzeug:v-1')).toEqual({ screen: 'materials', detail: 'fahrzeuge:v-1' })
    expect(imUmleitung('indirect:person:s-1')).toEqual({ screen: 'materials', detail: 'werkzeug:person:s-1' })
    expect(imUmleitung('indirect:meldungen')).toEqual({ screen: 'indirect-materials', detail: 'meldungen' })
    expect(imUmleitung('indirect:termine')).toEqual({ screen: 'indirect-materials', detail: 'termine' })
    expect(imUmleitung('lager')).toBeNull()
    expect(imUmleitung('werkzeug')).toBeNull()
  })

  it('leitet den Grund aus dem Ziel ab', () => {
    expect(grundAutomatisch('umbuchung', 'magazin')).toBe('rueckgabe')
    expect(grundAutomatisch('umbuchung', 'fahrzeug:v-1')).toBe('zuteilung')
    expect(grundAutomatisch('zugang', 'magazin')).toBe('neu')
    expect(grundAutomatisch('abgang', 'magazin')).toBe('defekt')
  })
})
