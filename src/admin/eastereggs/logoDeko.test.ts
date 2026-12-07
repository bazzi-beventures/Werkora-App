import { describe, expect, it } from 'vitest'
import { inhaltsRahmen, logoFarbe } from './logoDeko'

// Pixel als RGBA-Liste; `null` = durchsichtig.
function bild(px: Array<[number, number, number] | null>): Uint8ClampedArray {
  const d = new Uint8ClampedArray(px.length * 4)
  px.forEach((p, i) => {
    if (!p) return
    d.set([...p, 255], i * 4)
  })
  return d
}

const BLAU: [number, number, number] = [48, 129, 171]
const GRAU: [number, number, number] = [120, 120, 120]
const WEISS: [number, number, number] = [255, 255, 255]

describe('logoDeko', () => {
  it('findet den sichtbaren Inhalt im durchsichtigen Rand', () => {
    // 4×3, sichtbar nur (1,1) und (2,2)
    const px: Array<[number, number, number] | null> = Array(12).fill(null)
    px[1 * 4 + 1] = BLAU
    px[2 * 4 + 2] = BLAU
    expect(inhaltsRahmen(bild(px), 4, 3)).toEqual({ x: 1, y: 1, w: 2, h: 2 })
    expect(inhaltsRahmen(bild(Array(12).fill(null)), 4, 3)).toBeNull()
  })

  it('nimmt die kräftige Farbe des Logos, nicht das Grau der Schrift', () => {
    const px = [...Array(60).fill(GRAU), ...Array(40).fill(BLAU)]
    expect(logoFarbe(bild(px))).toBe('#3081ab')
  })

  it('nimmt bei einem weissen Logo Weiss', () => {
    expect(logoFarbe(bild([WEISS, WEISS, null]))).toBe('#ffffff')
  })

  it('übergeht einen winzigen Farbakzent', () => {
    const px = [...Array(99).fill(WEISS), [200, 20, 20] as [number, number, number]]
    expect(logoFarbe(bild(px))).toBe('#fefdfd')
  })

  it('liefert null ohne deckende Pixel', () => {
    expect(logoFarbe(bild([null, null]))).toBeNull()
  })
})
