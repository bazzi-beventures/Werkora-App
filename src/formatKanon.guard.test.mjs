// @vitest-environment node
import { readdirSync, readFileSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'
import { describe, it, expect } from 'vitest'

/**
 * Ein CHF- und ein Datumsformatierer — Zaun gegen die lokale Kopie
 * (docs/specs/tech-schulden-2026-12.md §5.3, Charge W).
 *
 * Bis 2026-12 standen neben dem Kanon `admin/utils/format.ts` sieben CHF- und
 * acht Datumsformatierer in den Screens, mit je eigener Ausgabe (einer ohne
 * Tausender-Apostroph). Gemeldet wird jede **Definition** eines dieser Namen
 * ausserhalb des Kanons — ein Re-Export (`export { todayISO } from …`) ist keine.
 * Wer eine andere Ausgabe braucht, legt im Kanon eine benannte Variante an
 * (`fmtBetragOhneCHF`, `fmtWaehrung`, `fmtTag`), statt lokal zu kopieren.
 *
 * Bewusst .mjs mit node:fs wie dateiBudget.guard.test.mjs.
 */
const SRC = resolve(process.cwd(), 'src')
const KANON = 'admin/utils/format.ts'

const NAMEN = [
  'fmtCHF', 'fmtChf', 'formatChf', 'formatCHF', 'fmtBetrag', 'fmtBetragOhneCHF', 'fmtWaehrung',
  'fmtDate', 'formatDate', 'fmtTag', 'todayISO', 'todayIso',
]
// `function name(` oder `const name = (…) =>` / `= function` — eine Variable, die nur
// einen Wert hält (`const todayIso = toDateStr(new Date())`), ist kein Formatierer.
const N = `(${NAMEN.join('|')})`
const DEFINITION = new RegExp(
  String.raw`^\s*(?:export\s+)?(?:async\s+function\s+${N}\b|function\s+${N}\b|(?:const|let|var)\s+${N}\s*(?::[^=]+)?=\s*(?:async\s+)?(?:\(|function\b|\w+\s*=>))`,
  'gm',
)

// Bestand mit Grund — darf nur sinken. Die Ausgabe weicht absichtlich ab.
const AUSNAHMEN = {
  'admin/personal/HrReportsScreen.tsx:fmtDate': 'mit Wochentag, ohne Jahr («Mo., 07.12.»)',
  'shared/MyTickets.tsx:fmtDate': 'zweistelliges Jahr, leer statt «—», ungültig → leer',
  'admin/kpis/tabs/WartungTab.tsx:fmtDate': 'ohne führende Null («7.12.2026»); Umstellen ändert die Anzeige',
}

/** Funde `datei:name` in `{ rel: quelltext }` — ausgelagert, damit die Probe es prüfen kann. */
export function funde(quellen) {
  const treffer = []
  for (const [rel, text] of Object.entries(quellen)) {
    if (rel === KANON) continue
    for (const m of text.matchAll(DEFINITION)) treffer.push(`${rel}:${m[1] ?? m[2] ?? m[3]}`)
  }
  return treffer.sort()
}

function quellen() {
  const aus = {}
  for (const e of readdirSync(SRC, { recursive: true, withFileTypes: true })) {
    if (!e.isFile() || !/\.(tsx?|mjs)$/.test(e.name) || /\.test\.(tsx?|mjs)$/.test(e.name)) continue
    const pfad = join(e.parentPath, e.name)
    const rel = relative(SRC, pfad).replaceAll('\\', '/')
    if (rel.startsWith('api/generated/')) continue
    aus[rel] = readFileSync(pfad, 'utf8')
  }
  return aus
}

describe('Format-Kanon', () => {
  const ist = funde(quellen())

  it('keine lokale Kopie eines Formatierers ausserhalb von admin/utils/format.ts', () => {
    expect(ist.filter(f => !(f in AUSNAHMEN))).toEqual([])
  })

  it('jede Ausnahme gibt es noch (sonst streichen)', () => {
    expect(Object.keys(AUSNAHMEN).filter(a => !ist.includes(a))).toEqual([])
  })

  it('der Kanon definiert die Namen selbst (sonst griffe der Zaun ins Leere)', () => {
    const kanon = readFileSync(join(SRC, KANON), 'utf8')
    for (const n of ['fmtCHF', 'fmtDate', 'fmtTag', 'todayISO']) expect(kanon).toMatch(new RegExp(`export function ${n}\\(`))
  })

  it('Probe: meldet jede Form einer neuen Kopie, nicht aber Re-Exporte und Aufrufe', () => {
    expect(funde({
      'a.tsx': "function fmtChf(n: number) {\n  return ''\n}\n",
      'b.ts': "export const fmtBetrag = (n: number) => n.toFixed(2)\n",
      'c.tsx': "  const fmtDate = (v: unknown) => String(v)\n",
      'd.ts': "export { todayISO } from '../admin/utils/format'\nconst x = fmtCHF(1)\n",
      'e.ts': "export { todayISO as todayIso } from '../admin/utils/format'\n",
      'f.tsx': "    const todayIso = toDateStr(new Date())\n",
      [KANON]: 'export function fmtCHF(amount: number): string {\n',
    })).toEqual(['a.tsx:fmtChf', 'b.ts:fmtBetrag', 'c.tsx:fmtDate'])
  })
})
