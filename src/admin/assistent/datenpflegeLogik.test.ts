import { describe, expect, it } from 'vitest'
import type { Nachricht } from '../../api/assistent'
import { MAX_FAELLE, auswahlFaelle, datenleichenVon, dublettenVon, fallZiel, wertText, zaehlerText, ziehtUmText } from './datenpflegeLogik'

const nachricht = (art: Nachricht['art'], daten: Record<string, unknown>): Nachricht => ({
  id: 'n', rolle: 'assistent', art, text: '', created_at: '2026-12-07T08:00:00Z', daten,
})

describe('datenpflegeLogik', () => {
  it('zählt ohne Nullen, mit Ein- und Mehrzahl', () => {
    expect(zaehlerText({ dateien: 12, kommentare: 1, termine: 0 })).toBe('12 Dateien · 1 Kommentar')
    expect(zaehlerText({})).toBe('nichts verknüpft')
  })

  it('sagt beim Projekt, dass alles ins Hauptprojekt zieht', () => {
    expect(ziehtUmText('projekt', { dateien: 8, kommentare: 3 }, 'Seeweg 4'))
      .toBe('8 Dateien · 3 Kommentare ziehen ins Hauptprojekt «Seeweg 4».')
    expect(ziehtUmText('kunde', { projekte: 2 }, 'Keller AG')).toBe('2 Projekte kommen zu «Keller AG».')
    expect(ziehtUmText('projekt', {}, 'X')).toBe('Am zweiten Projekt hängt nichts.')
  })

  it('zeigt Werte lesbar', () => {
    expect(wertText(null)).toBe('—')
    expect(wertText(['a@x.ch', 'b@x.ch'])).toBe('a@x.ch, b@x.ch')
    expect(wertText([{ name: 'Eva', telefon: '079' }])).toBe('Eva 079')
  })

  it('liest Karten robust', () => {
    expect(dublettenVon(nachricht('dubletten', { art: 'projekt', gruppen: [{ eintraege: [{}] }, { eintraege: [{}, {}] }] })))
      .toMatchObject({ art: 'projekt', total: 1 })
    expect(dublettenVon(nachricht('dubletten', {})).gruppen).toEqual([])
    expect(datenleichenVon(nachricht('datenleichen', { gruppen: 'x' })).gruppen).toEqual([])
  })

  it('führt Fälle in die richtige Maske', () => {
    expect(fallZiel({ typ: 'projekt', id: 'p', vorschlag: {} })).toEqual({ screen: 'projects', id: 'p' })
    expect(fallZiel({ typ: 'entwurf', id: 'e', vorschlag: {} })).toEqual({ screen: 'project-drafts' })
  })

  it('nimmt nur gewählte Fälle mit Aktion, Standard ist die erste', () => {
    const gruppen = [{
      code: 'projekt_fertig_offen', titel: 'Fertig, aber offen', anzahl: 2,
      faelle: [
        { code: 'projekt_fertig_offen', typ: 'projekt' as const, id: 'p1', titel: 'A', grund: '', aktionen: ['abschliessen', 'archivieren'], vorschlag: {} },
        { code: 'projekt_fertig_offen', typ: 'projekt' as const, id: 'p2', titel: 'B', grund: '', aktionen: ['abschliessen'], vorschlag: {} },
      ],
    }, {
      code: 'kunde_ohne_kontakt', titel: 'Ohne Kontakt', anzahl: 1,
      faelle: [{ code: 'kunde_ohne_kontakt', typ: 'kunde' as const, id: 'k1', titel: 'K', grund: '', aktionen: [], vorschlag: {} }],
    }]
    const gewaehlt = new Set(['projekt_fertig_offen:p1', 'kunde_ohne_kontakt:k1'])
    expect(auswahlFaelle(gruppen, gewaehlt, {})).toEqual([{ code: 'projekt_fertig_offen', id: 'p1', aktion: 'abschliessen' }])
    expect(auswahlFaelle(gruppen, gewaehlt, { projekt_fertig_offen: 'archivieren' })[0].aktion).toBe('archivieren')
    expect(MAX_FAELLE).toBe(20)
  })
})
