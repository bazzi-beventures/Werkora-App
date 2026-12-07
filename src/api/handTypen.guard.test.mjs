// @vitest-environment node
import { readFileSync, readdirSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { describe, it, expect } from 'vitest'

/**
 * Handgeschriebene Typen im API-Layer (Ratchet) — Spec
 * docs/specs/tech-schulden-2026-12.md §6 Charge T (6), Befund §5.2.
 *
 * Warum: seit Charge N ist der Antwort-Vertrag ein Generat. Eine JSON-Route
 * bekommt im Backend ein Antwort-Modell, `npm run api:gen` schreibt daraus
 * `api/generated/schema.ts`, und der Typ im Frontend ist ein Alias
 * `Antwort<'Name'>` — nie von Hand (Wurzel-CLAUDE.md, «API-Vertrag»). Ein
 * handgeschriebenes Interface kann still vom Backend abweichen; die CI merkt es
 * nicht. Die Regel stand nur als Satz da, und `src/api/` trägt noch 339
 * `export interface` und 20 `export type X = {` gegen 107
 * `export type X = Antwort<…>`-Aliase (Stand 2026-12-06).
 *
 * Nicht jedes davon ist ein Antwort-Typ (Request-Bodies, Queue-Einträge, Teile
 * von Antworten) — deshalb ein Bestand je Datei statt eines Verbots. Er darf nur
 * sinken: wer eine Antwort auf `Antwort<'…'>` umstellt, senkt die Zahl hier.
 * Ein neuer Request-Typ zählt mit; er gehört wenn möglich ebenfalls ins
 * Generat (Anfrage-Modell im Backend) oder als `type X = Antwort<…>['feld']`.
 *
 * Gezählt: `export interface Name` und `export type Name = {` (auch generisch)
 * am Zeilenanfang, in `src/api/` ohne `generated/` und ohne Tests.
 */
const SRC = resolve(process.cwd(), 'src')

const MUSTER = /^[ \t]*export[ \t]+(?:interface[ \t]+\w+|type[ \t]+\w+(?:<[^=\n]*>)?[ \t]*=[ \t]*\{)/gm

// Stand 2026-12-06 (9ad12f2): 359 in 71 Dateien (339 interface, 20 type = {).
const BESTAND = {
  'api/admin/absences.ts': 1,
  'api/admin/aftersales.ts': 3,
  'api/admin/corrections.ts': 1,
  'api/admin/customers.ts': 8,
  'api/admin/dashboard.ts': 3,
  'api/admin/documentBackup.ts': 4,
  'api/admin/eastereggs.ts': 4,
  'api/admin/ferienkonten.ts': 1,
  'api/admin/ferienplanung.ts': 1,
  'api/admin/hagelschaden.ts': 13,
  'api/admin/hagelschadenDispo.ts': 11,
  'api/admin/hr.ts': 8,
  'api/admin/inventory.ts': 16,
  'api/admin/invoices.ts': 3,
  'api/admin/kpiAssistent.ts': 10,
  'api/admin/listPage.ts': 2,
  'api/admin/mailEingang.ts': 23,
  'api/admin/materialImport.ts': 6,
  'api/admin/materials.ts': 12,
  'api/admin/pricingRules.ts': 2,
  'api/admin/projectTaskTemplates.ts': 1,
  'api/admin/projects.ts': 16,
  'api/admin/quoteTemplates.ts': 2,
  'api/admin/quotes.ts': 1,
  'api/admin/reminders.ts': 3,
  'api/admin/scheduling.ts': 3,
  'api/admin/skills.ts': 6,
  'api/admin/staff.ts': 3,
  'api/admin/suppliers.ts': 2,
  'api/admin/tasks.ts': 7,
  'api/admin/tenant.ts': 8,
  'api/admin/units.ts': 2,
  'api/admin/users.ts': 7,
  'api/admin/warranty.ts': 3,
  'api/admin/werkoraBonus.ts': 4,
  'api/adminPush.ts': 2,
  'api/assistent.ts': 1,
  'api/auth.ts': 2,
  'api/autoBreak.ts': 2,
  'api/buchhaltung.ts': 1,
  'api/chat.ts': 16,
  'api/client.ts': 1,
  'api/correction.ts': 2,
  'api/errorLogs.ts': 4,
  'api/featureRequests.ts': 14,
  'api/help.ts': 5,
  'api/idb.ts': 1,
  'api/inventory.ts': 4,
  'api/kreditoren.ts': 15,
  'api/lieferscheinQueue.ts': 2,
  'api/lieferscheine.ts': 3,
  'api/materialCatalog.ts': 2,
  'api/modules.ts': 1,
  'api/newsletter.ts': 3,
  'api/offlineStore.ts': 3,
  'api/photoQueue.ts': 2,
  'api/platform.ts': 13,
  'api/projectDrafts.ts': 5,
  'api/projectFiles.ts': 1,
  'api/projectTasks.ts': 1,
  'api/push.ts': 1,
  'api/rapportQueue.ts': 6,
  'api/rapportSync.ts': 2,
  'api/registerSW.ts': 1,
  'api/rueckmeldung.ts': 7,
  'api/serviceBegleitung.ts': 2,
  'api/serviceHealth.ts': 13,
  'api/startSnapshot.ts': 1,
  'api/support.ts': 13,
  'api/wiki.ts': 4,
  'api/zeitQueue.ts': 3,
}

function treffer(src) {
  return src.match(MUSTER)?.length ?? 0
}

function zaehlen() {
  const ist = {}
  for (const e of readdirSync(join(SRC, 'api'), { recursive: true, withFileTypes: true })) {
    if (!e.isFile() || !/\.tsx?$/.test(e.name)) continue
    const rel = join(e.parentPath, e.name).slice(SRC.length + 1).replaceAll('\\', '/')
    if (rel.startsWith('api/generated/') || /\.test\.tsx?$/.test(rel)) continue
    const n = treffer(readFileSync(join(SRC, rel), 'utf8'))
    if (n) ist[rel] = n
  }
  return ist
}

function pruefe(ist, bestand) {
  const probleme = []
  for (const [rel, n] of Object.entries(ist).sort()) {
    const erlaubt = bestand[rel] ?? 0
    if (n > erlaubt) {
      probleme.push(`${rel}: ${n} handgeschriebene Typen, Bestand ${erlaubt} — Antwort-Typen als `
        + "Alias Antwort<'Name'> aus dem Generat (npm run api:gen), nicht von Hand")
    }
  }
  for (const [rel, erlaubt] of Object.entries(bestand).sort()) {
    const n = ist[rel] ?? 0
    if (n < erlaubt) {
      probleme.push(`${rel}: nur noch ${n} (Bestand ${erlaubt}) — Bestand senken`
        + (n === 0 ? ' bzw. Eintrag streichen' : ''))
    }
  }
  return probleme
}

describe('api/ — handgeschriebene Typen', () => {
  // Ohne diese Probe wäre der Ratchet auch grün, wenn der Scan ins Leere greift.
  it('scannt api/ und erkennt die Muster', () => {
    expect(treffer('export interface Foo {\n  a: string\n}')).toBe(1)
    expect(treffer('export type Bar = {\n  b: number\n}')).toBe(1)
    expect(treffer('export type Baz<T extends object> = { t: T }')).toBe(1)
    expect(treffer("export type Alias = Antwort<'Name'>")).toBe(0)
    expect(treffer("export type Union =\n  | 'a'\n  | 'b'")).toBe(0)
    expect(treffer('interface Intern { x: 1 }')).toBe(0)
    const ist = zaehlen()
    expect(Object.keys(ist).length).toBeGreaterThan(50)
    expect(Object.keys(ist).some((rel) => rel.startsWith('api/generated/'))).toBe(false)
  })

  it('meldet jede Abweichung (Regel an erfundenen Zahlen)', () => {
    const probleme = pruefe({ 'neu.ts': 1, 'mehr.ts': 3, 'gleich.ts': 2 },
      { 'mehr.ts': 2, 'gleich.ts': 2, 'weg.ts': 1 }).join('\n')
    expect(probleme).toContain('neu.ts: 1 handgeschriebene Typen, Bestand 0')
    expect(probleme).toContain('mehr.ts: 3 handgeschriebene Typen, Bestand 2')
    expect(probleme).toContain('weg.ts: nur noch 0 (Bestand 1) — Bestand senken bzw. Eintrag streichen')
    expect(probleme).not.toContain('gleich.ts')
  })

  it('kein neuer handgeschriebener Typ', () => {
    expect(pruefe(zaehlen(), BESTAND)).toEqual([])
  })
})
