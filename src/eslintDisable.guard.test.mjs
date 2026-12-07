// @vitest-environment node
import { readFileSync, readdirSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { describe, it, expect } from 'vitest'

/**
 * Kein eslint-disable ohne Begründung (Ratchet) — Spec
 * docs/specs/tech-schulden-2026-12.md §6 Charge T (7), Befund §5.4.
 *
 * Warum: ein Disable nimmt die Stelle ganz aus dem ESLint-Gate
 * (scripts/eslint-gate.mjs). Beim Abbau von `react-hooks/exhaustive-deps` waren
 * drei der 49 Stellen echte Fehler (Mandantenwechsel zeigte und speicherte den
 * Stand des vorigen Mandanten). Die bewussten Ausnahmen tragen seither eine
 * Begründungszeile — verlangt hat sie bisher nur ein Kommentar im Gate-Skript,
 * und 13 von 30 Disables hatten keine. Die sind mit diesem Zaun nachgetragen.
 *
 * Regel: jede Direktive `eslint-disable`, `eslint-disable-next-line`,
 * `eslint-disable-line` (als `//` oder `/* … *\/`) trägt ihren Grund
 *   - in der Zeile direkt darüber, als Kommentarzeile (`// …`, ` * …`, `… *\/`), oder
 *   - am Ende der Direktive nach ` -- ` (ESLint-Syntax für die Beschreibung).
 * Gilt für alles unter src/, auch Tests. Der Bestand ohne Begründung ist leer
 * und bleibt es; eine Ausnahme gibt es nicht, nur eine Begründung.
 */
const SRC = resolve(process.cwd(), 'src')

// Direktive = Kommentaranfang, dann sofort `eslint-disable…` (Prosa wie
// «`eslint-disable-next-line` wirkt nicht» in einem Kommentar zählt nicht).
const DIREKTIVE = /(?:\/\/|\/\*)\s*eslint-disable(?:-next-line|-line)?(?![\w-])(.*)$/

function istKommentarzeile(zeile) {
  const z = zeile.trim()
  if (!z || DIREKTIVE.test(z)) return false
  return z.startsWith('//') || z.startsWith('*') || z.startsWith('/*') || z.endsWith('*/')
}

/** Zeilennummern (1-basiert) der Direktiven ohne Begründung. */
function ohneBegruendung(src) {
  const zeilen = src.split('\n')
  const out = []
  zeilen.forEach((zeile, i) => {
    const m = zeile.match(DIREKTIVE)
    if (!m) return
    const rest = m[1].replace(/\*\/\s*$/, '')
    if (/\s--\s*\S/.test(rest)) return
    if (i > 0 && istKommentarzeile(zeilen[i - 1])) return
    out.push(i + 1)
  })
  return out
}

function quellen() {
  return readdirSync(SRC, { recursive: true, withFileTypes: true })
    .filter((e) => e.isFile() && /\.(tsx?|mjs|js)$/.test(e.name))
    .map((e) => join(e.parentPath, e.name).slice(SRC.length + 1).replaceAll('\\', '/'))
    .filter((rel) => !rel.startsWith('api/generated/')
      // Diese Datei selbst: ihre Proben stehen als Strings, der Scan liest Zeilen.
      && rel !== 'eslintDisable.guard.test.mjs')
}

function alleDirektiven() {
  return quellen().reduce((n, rel) => n
    + readFileSync(join(SRC, rel), 'utf8').split('\n').filter((z) => DIREKTIVE.test(z)).length, 0)
}

function zaehlen() {
  const ist = {}
  for (const rel of quellen()) {
    const zeilen = ohneBegruendung(readFileSync(join(SRC, rel), 'utf8'))
    if (zeilen.length) ist[rel] = zeilen
  }
  return ist
}

describe('eslint-disable mit Begründung', () => {
  it('erkennt Direktiven mit und ohne Begründung', () => {
    expect(ohneBegruendung('  }, [a])\n  // eslint-disable-next-line react-hooks/exhaustive-deps\n')).toEqual([2])
    expect(ohneBegruendung('foo() // eslint-disable-line no-console')).toEqual([1])
    expect(ohneBegruendung('/* eslint-disable react-hooks/refs */')).toEqual([1])
    expect(ohneBegruendung('  // Nur beim Öffnen.\n  // eslint-disable-next-line react-hooks/exhaustive-deps')).toEqual([])
    expect(ohneBegruendung(' * Grund im Block.\n */\n/* eslint-disable no-empty */')).toEqual([])
    expect(ohneBegruendung('foo() // eslint-disable-line no-console -- Debug-Ausgabe im Test')).toEqual([])
    expect(ohneBegruendung('/* eslint-disable no-empty -- leer mit Absicht */')).toEqual([])
    // Zwei Direktiven übereinander: die obere begründet die untere nicht.
    expect(ohneBegruendung('// eslint-disable-next-line a\n// eslint-disable-next-line b')).toEqual([1, 2])
    // Prosa über die Direktive ist keine Direktive.
    expect(ohneBegruendung('// `eslint-disable-next-line` wirkt in JSX-Attributen nicht')).toEqual([])
    // Ohne diese Probe wäre der Zaun auch grün, wenn der Scan ins Leere greift.
    expect(alleDirektiven()).toBeGreaterThan(25)
  })

  it('jedes eslint-disable trägt seinen Grund', () => {
    const probleme = Object.entries(zaehlen()).map(([rel, zeilen]) =>
      `${rel}: Zeile ${zeilen.join(', ')} — Grund als Kommentarzeile darüber oder nach « -- » anhängen`)
    expect(probleme).toEqual([])
  })
})
