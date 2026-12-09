// Ohne Worker darf das Vorwärmen nichts anstossen: MapLibre wirft dort asynchron,
// am try vorbei (so im CI-Lauf von PR 1558 als «Worker is not defined» gesehen).
import { afterEach, describe, expect, it, vi } from 'vitest'
import * as maplibre from 'maplibre-gl'
import { vorwaermen } from './maplibre'

vi.mock('maplibre-gl', async importOriginal => ({
  ...(await importOriginal<typeof import('maplibre-gl')>()),
  prewarm: vi.fn(),
}))

afterEach(() => {
  vi.unstubAllGlobals()
  vi.mocked(maplibre.prewarm).mockClear()
})

describe('vorwaermen', () => {
  it('ohne Worker passiert nichts', () => {
    vi.stubGlobal('Worker', undefined)
    vorwaermen()
    expect(maplibre.prewarm).not.toHaveBeenCalled()
  })

  it('mit Worker werden die Worker vorab gestartet', () => {
    vi.stubGlobal('Worker', class {})
    vorwaermen()
    expect(maplibre.prewarm).toHaveBeenCalledTimes(1)
  })
})
