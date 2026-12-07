// @vitest-environment node
import { readFileSync, readdirSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { describe, it, expect } from 'vitest'

/**
 * Kein Kalenderdatum über UTC (Ratchet) — Spec docs/specs/tech-schulden-2026-12.md
 * §6 Charge T (3), Befund S2 in §2.
 *
 * Warum: `new Date().toISOString().slice(0, 10)` rechnet die lokale Zeit erst nach
 * UTC um und schneidet dann das Datum ab. In der Schweiz ist das zwischen
 * Mitternacht und 01:00 (Sommer 02:00) noch gestern, und eine lokale Mitternacht
 * (`new Date(j, m, 1)`) wird zum Vortag. So zeigten die HR-Berichte im Dezember
 * 30.11.–30.12. statt 1.–31.12., und sechs «heute»-Stellen lieferten nachts den
 * Vortag. S2 hat alle 15 Stellen auf `toDateStr`/`todayISO`/`monthRangeISO`
 * umgestellt; dieser Zaun hält den Stand.
 *
 * Gezählt werden `toISOString()`/`toJSON()` gefolgt von `.slice(0, 10)`,
 * `.substring(0, 10)`, `.substr(0, 10)` oder `.split('T')[0]` — auch über einen
 * Zeilenumbruch, ohne Kommentare und ohne Tests. Richtig ist das nur, wo
 * durchgehend in UTC gerechnet wird; solche Dateien stehen in AUSNAHMEN, mit Grund.
 */
const SRC = resolve(process.cwd(), 'src')

const MUSTER = /\.to(?:ISOString|JSON)\(\)\s*\.(?:(?:slice|substring|substr)\(\s*0\s*,\s*10\s*\)|split\(\s*['"`]T['"`]\s*\)\s*\[\s*0\s*\])/g

// Stand 2026-12-06 (nach S2): eine Datei.
const AUSNAHMEN = {
  // Serientermine: alsUtc() legt jedes Datum auf UTC-Mitternacht (Date.UTC), alsIso()
  // liest es dort wieder ab — durchgehend UTC, nie lokale Zeit; das Datum stimmt.
  'admin/operative/serienPruefung.ts': 1,
}

/** Kommentare entfernen, Zeilen erhalten. `//` nach `:` bleibt (URLs in Strings). */
function ohneKommentare(src) {
  return src
    .replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' '))
    .replace(/(^|[^:])\/\/.*$/gm, '$1')
}

function treffer(src) {
  return ohneKommentare(src).match(MUSTER)?.length ?? 0
}

function zaehlen() {
  const ist = {}
  for (const e of readdirSync(SRC, { recursive: true, withFileTypes: true })) {
    if (!e.isFile() || !/\.(tsx?|mjs)$/.test(e.name) || /\.test\.(tsx?|mjs)$/.test(e.name)) continue
    const rel = join(e.parentPath, e.name).slice(SRC.length + 1).replaceAll('\\', '/')
    const n = treffer(readFileSync(join(SRC, rel), 'utf8'))
    if (n) ist[rel] = n
  }
  return ist
}

function pruefe(ist, ausnahmen) {
  const probleme = []
  for (const [rel, n] of Object.entries(ist).sort()) {
    const erlaubt = ausnahmen[rel] ?? 0
    if (n > erlaubt) probleme.push(`${rel}: ${n}× Datum über UTC (erlaubt ${erlaubt}) — lokal rechnen: toDateStr/todayISO`)
  }
  for (const [rel, erlaubt] of Object.entries(ausnahmen).sort()) {
    const n = ist[rel] ?? 0
    if (n < erlaubt) probleme.push(`${rel}: nur noch ${n} (Ausnahme ${erlaubt}) — Ausnahme senken bzw. streichen`)
  }
  return probleme
}

describe('Kalenderdatum nicht über UTC', () => {
  it('erkennt die Muster, aber nicht in Kommentaren', () => {
    expect(treffer('const t = new Date().toISOString().slice(0, 10)')).toBe(1)
    expect(treffer('d.toISOString().slice(0,10); d.toJSON().substring(0, 10)')).toBe(2)
    expect(treffer("x.toISOString().split('T')[0]")).toBe(1)
    expect(treffer('d.toISOString()\n    .slice(0, 10)')).toBe(1)
    expect(treffer('// Bewusst nicht `toISOString().slice(0, 10)`')).toBe(0)
    expect(treffer('/* toISOString().slice(0, 10) */ const u = "https://x"')).toBe(0)
    expect(treffer('d.toISOString().slice(0, 16)')).toBe(0)
    expect(zaehlen()['admin/operative/serienPruefung.ts']).toBe(1)
  })

  it('meldet jede Abweichung (Regel an erfundenen Zahlen)', () => {
    const probleme = pruefe({ 'neu.ts': 1, 'utc.ts': 1 }, { 'utc.ts': 1, 'weg.ts': 1 }).join('\n')
    expect(probleme).toContain('neu.ts: 1× Datum über UTC (erlaubt 0)')
    expect(probleme).toContain('weg.ts: nur noch 0 (Ausnahme 1)')
    expect(probleme).not.toContain('utc.ts')
  })

  it('kein neues Datum über UTC', () => {
    expect(pruefe(zaehlen(), AUSNAHMEN)).toEqual([])
  })
})
