// Toter Code im Frontend (Ratchet, knip) — Spec docs/specs/tech-schulden-2026-12.md
// §7.2, Gegenstück zu tests/unit/test_toter_code.py im Backend.
//
// knip folgt den Importen ab den beiden Einstiegen (Mandanten-App und
// Betreiber-Seite, knip.json) und meldet, was dabei nie erreicht wird: Dateien,
// Exporte, exportierte Typen, doppelte Exporte, Abhängigkeiten in package.json.
// Tests zählen als Aufrufer (Vitest-Plugin von knip), ein Export, den nur die
// eigene Datei braucht, nicht (`ignoreExportsUsedInFile`).
//
// Was am 2026-12-16 schon da war, steht in BESTAND. Ein neuer Fund bricht das
// Gate: entfernen, nicht aufnehmen. Ist ein Fund erledigt, verlangt das Gate,
// ihn zu streichen. Der Bestand sinkt wöchentlich mit dem Abbau-PR (Skill
// `schuld-abbau`); gelesen auch von scripts/schuld_stand.py. Ist ein Fund falsch
// (Einstieg, den knip nicht kennt), gehört er in knip.json, nicht hierher.
//
// Läuft im Job «ESLint-Gate» über `npm run lint:gate` (rund 2 s, kein eigener Job).
import { execFileSync } from 'node:child_process'
import { pruefeListe } from './schuldBestand.mjs'

const BESTAND = [
  'devDependencies package.json: @types/markdown-it',
  'duplicates src/adminSite/screens/tabs/TestingTab.tsx: TestingTab / default',
  'duplicates src/shared/BetaBadge.tsx: BetaBadge / default',
  'exports src/admin/operative/projectDetail/FileSection.tsx: CATEGORY_LABELS',
  'exports src/admin/operative/projectDetail/tabs.tsx: CATEGORY_LABELS',
  'exports src/adminSite/screens/tabs/TestingTab.tsx: default',
  'exports src/api/admin/inventory.ts: adminApi.listMyStockCounts',
  'exports src/shared/absenzArten.ts: brauchtFreigabe',
  'types src/admin/kpis/types.ts: FilterGroup',
  'types src/admin/operative/PdfExtractionReviewModal.tsx: ExtractedPosition',
  'types src/admin/operative/PdfExtractionReviewModal.tsx: ExtractedProduct',
  'types src/admin/operative/projectDetail/tabs.tsx: ProjectApproval',
  'types src/admin/operative/projectDetail/tabs.tsx: ProjectFile',
  'types src/admin/operative/projectDetail/tabs.tsx: ProjectFileCategory',
  'types src/admin/operative/projectDetail/tabs.tsx: ProjectTask',
  'types src/api/admin/ferienplanung.ts: AssistentThema',
  'types src/api/admin/ferienplanung.ts: FerienPerson',
  'types src/api/admin/ferienplanung.ts: PlanerSperrfrist',
  'types src/api/admin/ferienplanung.ts: Vorlage',
  'types src/api/admin/inventory.ts: adminApi.CountStatus',
  'types src/api/admin/invoices.ts: adminApi.BexioBadgeState',
  'types src/api/admin/payments.ts: adminApi.ReconcileSummary',
  'types src/api/admin/tenant.ts: adminApi.ScheduleDistance',
  'types src/api/admin/tenant.ts: adminApi.TenantModulesSaved',
  'types src/api/datenpflege.ts: DatenpflegeEintrag',
  'types src/api/datenuebergabe.ts: DatenuebergabeDatei',
  'types src/api/indirectMaterialsMein.ts: MeineInventur',
  'types src/api/news.ts: NewsBereich',
  'types src/api/news.ts: NewsItem',
  'types src/api/platform.ts: platform.FeatureRegistryEntry',
  'types src/api/schedule.ts: ScheduleDay',
  'types src/api/serviceBegleitung.ts: AnfrageStatus',
  'types src/api/serviceBegleitung.ts: EinsatzStandWert',
  'types src/api/serviceBegleitung.ts: TerminOption',
]

function funde() {
  const roh = execFileSync('npx', ['--no-install', 'knip', '--reporter', 'json', '--no-exit-code'], {
    encoding: 'utf8',
    shell: process.platform === 'win32',
    maxBuffer: 32 * 1024 * 1024,
  })
  const liste = []
  for (const issue of JSON.parse(roh).issues) {
    for (const [typ, eintraege] of Object.entries(issue)) {
      if (!Array.isArray(eintraege)) continue
      for (const e of eintraege) {
        const name = Array.isArray(e)
          ? e.map(x => x.name).join(' / ')
          : (e.namespace ? `${e.namespace}.` : '') + (e.name ?? '')
        liste.push(`${typ} ${issue.file}: ${name}`)
      }
    }
  }
  return liste
}

const ist = funde()
if (process.argv.includes('--liste')) {
  console.log(ist.sort().map(f => `  '${f}',`).join('\n'))
  process.exit(0)
}
const probleme = pruefeListe(ist, BESTAND)
if (probleme.length > 0) {
  console.error(`Toter Code (knip): ${probleme.length} Abweichung(en) vom Bestand\n`)
  for (const p of probleme) console.error('  ' + p)
  console.error('\nDetails: npx knip')
  process.exit(1)
}
console.log(`Toter Code (knip): ${ist.length} Funde, alle im Bestand`)
