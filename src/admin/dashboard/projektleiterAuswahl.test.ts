import { describe, expect, it } from 'vitest'
import { nachProjektleiter, projektleiterOptionen } from './projektleiterAuswahl'

describe('projektleiterOptionen', () => {
  it('nimmt nur Mitarbeiter mit Projektleiter-Häkchen, nach Name', () => {
    expect(projektleiterOptionen([
      { id: '1', name: 'Zehnder', projektleiter: true },
      { id: '2', name: 'Monteur', projektleiter: false },
      { id: '3', name: 'Albrecht', projektleiter: true },
      { id: '4', name: 'Ohne', projektleiter: null },
    ])).toEqual([{ id: '3', name: 'Albrecht' }, { id: '1', name: 'Zehnder' }])
  })
})

describe('nachProjektleiter', () => {
  const rows = [
    { id: 1, projektleiter_id: 'a' },
    { id: 2, projektleiter_id: 'b' },
    { id: 3, projektleiter_id: null },
    { id: 4 },
  ]
  it('ohne Auswahl alle Zeilen', () => {
    expect(nachProjektleiter(rows, null)).toBe(rows)
    expect(nachProjektleiter(rows, undefined)).toBe(rows)
  })
  it('mit Auswahl nur die Zeilen dieses Projektleiters', () => {
    expect(nachProjektleiter(rows, 'a').map(r => r.id)).toEqual([1])
  })
})
