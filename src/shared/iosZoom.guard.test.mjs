import { readFileSync, readdirSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'
import { describe, it, expect } from 'vitest'

/**
 * Ratchet für die iOS-Zoom-Regeln (shared/iosZoom.css, WS-57).
 *
 * Safari zoomt beim Fokus in ein Feld unter 16px und beim Doppeltipp hinein
 * und nicht mehr heraus.
 * jsdom kennt weder das Zoomen noch `pointer: coarse` — hier stehen deshalb
 * Quelltext-Zusicherungen für das, woran die Regeln hängen: beide Einstiege
 * laden sie, die 16px greifen auch in Portalen und gegen Inline-Styles, ohne
 * ein bewusst grösseres Feld zu schrumpfen, und der Doppeltipp zoomt nicht.
 *
 * Bewusst .mjs mit node:fs wie dateiBudget.guard.test.mjs.
 */
const SRC = resolve(process.cwd(), 'src')
const lies = (rel) => readFileSync(join(SRC, rel), 'utf8')
const ohneKommentare = (css) => css.replace(/\/\*[\s\S]*?\*\//g, '')

function dateien(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap(e => {
    const pfad = join(dir, e.name)
    if (e.isDirectory()) return dateien(pfad)
    return /\.tsx$/.test(e.name) && !e.name.includes('.test.') ? [pfad] : []
  })
}

/** Öffnende JSX-Tags von input/textarea/select samt Attributen. */
function feldTags(quelle) {
  const tags = []
  for (const m of quelle.matchAll(/<(input|textarea|select)\b/g)) {
    let tiefe = 0
    let j = m.index + m[0].length
    for (; j < quelle.length; j++) {
      const c = quelle[j]
      if (c === '{') tiefe++
      else if (c === '}') tiefe--
      else if (c === '>' && tiefe === 0) break
    }
    tags.push(quelle.slice(m.index, j))
  }
  return tags
}

describe('iOS-Zoom-Regel', () => {
  it('wird von beiden Einstiegen geladen', () => {
    expect(lies('main.tsx')).toMatch(/import '\.\/shared\/iosZoom\.css'/)
    expect(lies('adminSite/main.tsx')).toMatch(/import '\.\.\/shared\/iosZoom\.css'/)
  })

  it('gilt auch in Portalen und gegen Inline-Styles', () => {
    const css = ohneKommentare(lies('shared/iosZoom.css'))
    expect(css).toMatch(/@media \(pointer: coarse\)/)
    expect(css).toMatch(/font-size:\s*16px\s*!important/)
    // Kein #root-Präfix: die Hilfe-/Support-Blase hängt per Portal an <body>.
    expect(css).not.toMatch(/#root/)
    for (const feld of ['input:not', 'textarea', 'select']) expect(css).toContain(feld)
  })

  it('nimmt den Doppeltipp-Zoom auf jedem Element weg, ohne Spezifität', () => {
    // An <html> allein käme der Wert nicht an: WebKit rechnet touch-action ab
    // jedem Scroll-Container neu. Der Universalselektor (Spezifität 0) lässt
    // Klassenregeln mit eigenem Wert (none, pan-y) gewinnen.
    const css = ohneKommentare(lies('shared/iosZoom.css'))
    expect(css).toMatch(/(^|\n)\* \{\s*touch-action: manipulation;\s*\}/)
  })

  it('kein Eingabefeld setzt inline mehr als 16px — die Regel würde es schrumpfen', () => {
    const zuGross = []
    for (const pfad of dateien(SRC)) {
      for (const tag of feldTags(readFileSync(pfad, 'utf8'))) {
        const m = tag.match(/fontSize:\s*['"]?(\d+(?:\.\d+)?)(px|rem|em)?/)
        if (!m) continue
        const px = m[2] === 'rem' || m[2] === 'em' ? Number(m[1]) * 16 : Number(m[1])
        if (px > 16) zuGross.push(`${relative(SRC, pfad)}: ${m[0]}`)
      }
    }
    expect(zuGross).toEqual([])
  })
})
