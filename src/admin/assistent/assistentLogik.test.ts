// Reine Helfer des Büro-Assistenten — docs/specs/buero-assistent-chat.md §6.
import { describe, expect, it } from 'vitest'
import type { Nachricht } from '../../api/assistent'
import { entwurfVon, ersetzeNachricht, optionenVon, trefferVon, zielVon } from './assistentLogik'

function n(art: Nachricht['art'], daten: Record<string, unknown>, id = 'n-1'): Nachricht {
  return { id, rolle: 'assistent', art, text: '', daten, created_at: '2026-12-06T07:00:00Z' }
}

describe('assistentLogik', () => {
  it('Treffer: Unbekanntes fällt weg', () => {
    const t = trefferVon(n('fundstellen', { treffer: [
      { typ: 'projekt', id: 'p-1', titel: 'Seeweg' }, { typ: 'rechnung', id: 'r-1' }, null, { typ: 'kunde' },
    ] }))
    expect(t.map(x => x.id)).toEqual(['p-1'])
    expect(trefferVon(n('fundstellen', { treffer: 'kaputt' }))).toEqual([])
  })

  it('Optionen nur Text', () => {
    expect(optionenVon(n('rueckfrage', { optionen: ['A', 3, 'B'] }))).toEqual(['A', 'B'])
  })

  it('Entwurf mit Vorgaben, wenn Felder fehlen', () => {
    const e = entwurfVon(n('entwurf', { text: 'Grüezi', hinweise: ['x', 1], quellen: [{ typ: 'x', id: 'a', titel: 'b' }] }))
    expect(e).toEqual({ an: null, an_herkunft: null, betreff: '', text: 'Grüezi', quellen: [], hinweise: ['x'], erledigt: false })
  })

  it('Ziel: Projekt und Kunde direkt, Mail in den Eingang', () => {
    expect(zielVon({ typ: 'projekt', id: 'p-1' })).toEqual({ screen: 'projects', id: 'p-1' })
    expect(zielVon({ typ: 'kunde', id: 'k-1' })).toEqual({ screen: 'customers', id: 'k-1' })
    expect(zielVon({ typ: 'mail', id: 'm-1' })).toEqual({ screen: 'eingang' })
  })

  it('ersetzt nur die geänderte Nachricht', () => {
    const a = n('text', {}, 'a'), b = n('entwurf', { text: 'alt' }, 'b')
    const neu = n('entwurf', { text: 'neu' }, 'b')
    expect(ersetzeNachricht([a, b], neu)).toEqual([a, neu])
  })
})
