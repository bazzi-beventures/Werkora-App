import { readFileSync, readdirSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'
import { describe, it, expect } from 'vitest'

/**
 * In der Oberfläche heisst es «Betriebsmaterial», nur im Code «Indirect Materials».
 *
 * Spec docs/specs/indirect-materials.md §14.1 (E17, Betreiber 10.12.2026): alles, was ein
 * Nutzer liest — Navigation, Titel, Kachel, App, Fehler- und Protokolltexte —, sagt
 * «Betriebsmaterial». Flag-Schlüssel, Routen, Dateien und Ordner bleiben englisch, dafür
 * prüft der Ratchet nur die zwei Wörter mit Leerzeichen, in jeder Schreibweise, ausserhalb
 * von Kommentaren. Das Generat (`api/generated`) beschreibt den Code, nicht die Oberfläche.
 *
 * Bewusst .mjs mit node:fs wie dateiBudget.guard.test.mjs.
 */
const SRC = resolve(process.cwd(), 'src')
const AUSGENOMMEN = new Set(['betriebsmaterialName.guard.test.mjs'])
const VERBOTEN = /indirect\s+materials?\b/i

function dateien(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap(e => {
    const pfad = join(dir, e.name)
    if (e.isDirectory()) return e.name === 'generated' ? [] : dateien(pfad)
    return /\.(ts|tsx|css)$/.test(e.name) && !/\.test\.tsx?$/.test(e.name) ? [pfad] : []
  })
}

/** Block- und Zeilenkommentare raus; `//` in einer URL (`https://`) bleibt stehen. */
export function ohneKommentare(text) {
  return text
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^:"'`])\/\/.*$/gm, '$1')
}

describe('Name «Betriebsmaterial»', () => {
  it('kein «Indirect Materials» als sichtbarer Text in src/', () => {
    const treffer = dateien(SRC)
      .map(p => relative(SRC, p).split('\\').join('/'))
      .filter(rel => !AUSGENOMMEN.has(rel))
      .filter(rel => VERBOTEN.test(ohneKommentare(readFileSync(join(SRC, rel), 'utf8'))))
    expect(treffer).toEqual([])
  })

  it('der Filter erkennt Text und lässt Kommentare durch', () => {
    expect(VERBOTEN.test(ohneKommentare('// Indirect Materials\nconst a = 1'))).toBe(false)
    expect(VERBOTEN.test(ohneKommentare('/* Indirect Materials */'))).toBe(false)
    expect(VERBOTEN.test(ohneKommentare('<span>Indirect Materials</span>'))).toBe(true)
    expect(VERBOTEN.test(ohneKommentare("label: 'indirect materials'"))).toBe(true)
  })
})
