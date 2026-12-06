// Guard: MapLibre-Laufzeit nur über admin/operative/maplibre.ts laden.
//
// Wer `maplibre-gl` direkt als Wert importiert, umgeht `setWorkerUrl` — im
// Build fehlt dann der Worker und die Karte bleibt bei «Karte konnte nicht
// geladen werden» stehen (Herleitung in maplibre.ts). Typ-Importe und das CSS
// sind erlaubt.
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const SRC = resolve(process.cwd(), 'src')
const ERLAUBT = 'admin/operative/maplibre.ts'

function dateien(dir) {
  return readdirSync(dir).flatMap(name => {
    const pfad = join(dir, name)
    if (statSync(pfad).isDirectory()) return dateien(pfad)
    return /\.(ts|tsx)$/.test(name) && !/\.test\./.test(name) ? [pfad] : []
  })
}

describe('MapLibre nur mit Worker-URL', () => {
  it('kein Wert-Import von maplibre-gl ausserhalb von maplibre.ts', () => {
    const verstoesse = []
    for (const pfad of dateien(SRC)) {
      const rel = relative(SRC, pfad).split('\\').join('/')
      if (rel === ERLAUBT) continue
      const text = readFileSync(pfad, 'utf8')
      for (const zeile of text.split('\n')) {
        if (/^\s*import\s+(?!type\b)[^'"]*from\s+['"]maplibre-gl['"]/.test(zeile)) verstoesse.push(`${rel}: ${zeile.trim()}`)
      }
    }
    expect(verstoesse).toEqual([])
  })
})
