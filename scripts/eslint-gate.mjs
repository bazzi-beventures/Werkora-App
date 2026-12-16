// Blockierendes Teil-Gate für ESLint — das Gegenstück zum Ruff-Gate der
// Backend-CI (docs/specs/refactoring-folgethemen.md §2, Ratchet-Muster aus §1).
//
// Warum nicht einfach `eslint .` blockierend schalten: der Bestand trug am
// 2026-08-24 noch 89 Warnings (Errors: 0). Ein Voll-Gate wäre ab dem ersten
// Tag rot und damit wertlos gewesen. Stattdessen blockieren genau die Regeln,
// deren Bestand auf 0 steht — so kann er dort nicht wieder wachsen, während der
// Rest im informativen Lauf sichtbar bleibt. Seit 2026-12-06 ist der volle
// Bestand bis auf `complexity` leer (seit 2026-12-16 in der Konfiguration, mit
// eigenem Ratchet unten); neue Regeln aus der Konfiguration kommen trotzdem erst
// nach ihrem Abbau in diese Liste.
//
// Was diese Liste wert ist, hat sich am 2026-08-24 gezeigt: ein `useEffect`
// unterhalb der frühen Returns in App.tsx (react-hooks/rules-of-hooks) ging
// durch die grüne CI und legte die Staging-PWA komplett lahm — React #310
// unmountet den ganzen Baum, der Nutzer sieht eine weisse Seite. ESLint hatte
// es im informativen Lauf als Error gemeldet; nur blockiert hat es niemand.
//
// Eine Regel kommt hinzu, sobald ihr Bestand 0 ist. Umgekehrt darf hier NIE
// etwas herausgenommen werden, um einen Lauf grün zu bekommen — dann ist der
// Findings-Fix die Aufgabe, nicht die Liste.
import path from 'node:path'
import { ESLint } from 'eslint'
import { pruefeZaehlung } from './schuldBestand.mjs'

const GATED = [
  'react-hooks/refs',      // Ref-Zugriff im Render-Rumpf
  'react-hooks/purity',    // unreine Aufrufe (Date.now(), Math.random()) im Render
  'react-hooks/globals',   // Modul-Variablen im Render mutiert
  'no-empty',              // leerer Block ohne erklärenden Kommentar
  // Seit 2026-08-23 dazu (Bestand auf 0 abgebaut):
  'react-hooks/immutability',               // Zugriff vor der Deklaration; Mutation gehookter Werte
  'react-hooks/use-memo',                   // nicht statisch pruefbare Dependency-Liste
  'react-hooks/preserve-manual-memoization',// manuelle Memoisierung, die der Compiler nicht halten kann
  // Seit 2026-08-24 dazu (letzter verbliebener Error abgebaut):
  'react-hooks/rules-of-hooks',             // Hook bedingt/nach einem fruehen Return aufgerufen
  // Seit 2026-11-16 dazu (Bestand auf 0 abgebaut). Was no-unused-vars wert ist:
  // beim Abbau standen zwei echte Fehler darunter — ein nie gerenderter
  // ToastHost (Wochenplan speicherte stumm) und ein ignorierter
  // initialTenantId (Fehler-Log zeigte trotz Mandanten-Bereich alle Mandanten).
  'prefer-const',                           // let ohne Neuzuweisung
  '@typescript-eslint/no-unused-vars',      // unbenutzte Importe/Variablen/Props (Praefix _ erlaubt)
  // Seit 2026-11-16 dazu (49 Stellen einzeln geprüft). Drei davon waren echte
  // Fehler: Service-Status sprang nach 60 s auf 30 Tage zurück, und mehrere
  // Konfigurations-Tabs zeigten und speicherten nach einem Mandantenwechsel den
  // Stand des vorigen Mandanten. Bewusste Ausnahmen (Mount-only, Hook-Objekte
  // je Render neu) tragen ein eslint-disable MIT Begründungszeile darüber.
  'react-hooks/exhaustive-deps',            // fehlende/instabile Hook-Abhaengigkeiten
  // Seit 2026-12-06 dazu (Bestand 81 → 0): Nicht-Komponenten (Hilfsfunktionen,
  // Konstanten, Hooks) stehen in einer eigenen .ts-Datei neben der Komponente,
  // sonst lädt Fast Refresh die ganze Seite neu statt nur die Komponente.
  'react-refresh/only-export-components',   // Komponenten-Datei exportiert auch anderes
]

// Komplexitäts-Ratchet (Spec docs/specs/tech-schulden-2026-12.md §7.2). Die Regel
// `complexity` (Grenze in eslint.config.js) ist NICHT gesperrt — beim Einführen
// am 2026-12-16 lagen 93 Funktionen in 79 Dateien darüber. Stattdessen steht hier
// je Datei, wie viele Funktionen über der Grenze liegen dürfen. Mehr als hier
// steht (oder eine neue Datei) bricht das Gate: zuerst einen Teil herausziehen
// (Hook, Unterkomponente, Tabelle statt if-Kette), nicht die Zahl anheben. Wer
// eine Funktion vereinfacht, MUSS die Zahl senken bzw. den Eintrag streichen —
// sonst wüchse an anderer Stelle derselben Datei unbemerkt Neues nach. Der
// Bestand sinkt wöchentlich mit dem Abbau-PR (Skill `schuld-abbau`).
// Schlüssel relativ zu bau-app/. Gelesen auch von scripts/schuld_stand.py.
const KOMPLEXITAET_BESTAND = {
  'src/admin/operative/MaterialsScreen.tsx': 4,
  'src/admin/operative/ProjectScheduleScreen.tsx': 4,
  'src/admin/tasks/TaskBoardScreen.tsx': 3,
  'src/admin/AdminApp.tsx': 2,
  'src/admin/operative/projectDetail/projectForm.ts': 2,
  'src/admin/operative/projectDetail/ReportsTab.tsx': 2,
  'src/admin/operative/ReportCreateForm.tsx': 2,
  'src/adminSite/screens/FeatureRequestsScreen.tsx': 2,
  'src/adminSite/screens/SupportTicketsScreen.tsx': 2,
  'src/admin/AdminSidebar.tsx': 1,
  'src/admin/buchhaltung/BelegKarte.tsx': 1,
  'src/admin/configuration/SettingsScreen.tsx': 1,
  'src/admin/dashboard/DashboardScreen.tsx': 1,
  'src/admin/dashboard/OverdueProjectsModal.tsx': 1,
  'src/admin/eastereggs/MandantenLogo.tsx': 1,
  'src/admin/eingang/EingangKarte.tsx': 1,
  'src/admin/eingang/MailEingangScreen.tsx': 1,
  'src/admin/eingang/VorschlagKarte.tsx': 1,
  'src/admin/einkauf/KreditorDetail.tsx': 1,
  'src/admin/einkauf/KreditorKopf.tsx': 1,
  'src/admin/indirectMaterials/BuchenDialog.tsx': 1,
  'src/admin/indirectMaterials/FahrzeugDialog.tsx': 1,
  'src/admin/indirectMaterials/ImportDialog.tsx': 1,
  'src/admin/indirectMaterials/InventurDialog.tsx': 1,
  'src/admin/indirectMaterials/UebergabeDialog.tsx': 1,
  'src/admin/indirectMaterials/UebergabeNeuDialog.tsx': 1,
  'src/admin/indirectMaterials/WerkzeugDialog.tsx': 1,
  'src/admin/lager/CountPlanModal.tsx': 1,
  'src/admin/MobileNav.tsx': 1,
  'src/admin/operative/CustomerForm.tsx': 1,
  'src/admin/operative/hagelschaden/HagelschadenScreen.tsx': 1,
  'src/admin/operative/InvoicesScreen.tsx': 1,
  'src/admin/operative/PdfExtractionReviewModal.tsx': 1,
  'src/admin/operative/projectDetail/AppointmentsCard.tsx': 1,
  'src/admin/operative/projectDetail/DetailsForm.tsx': 1,
  'src/admin/operative/projectDetail/InvoicesTab.tsx': 1,
  'src/admin/operative/projectDetail/kontaktKundenstamm.ts': 1,
  'src/admin/operative/projectDetail/ProjectDetailHeader.tsx': 1,
  'src/admin/operative/projectDetail/QuotesTab.tsx': 1,
  'src/admin/operative/projectDetail/useProjectForm.ts': 1,
  'src/admin/operative/projectDetail/WarrantyTab.tsx': 1,
  'src/admin/operative/ProjectDetailScreen.tsx': 1,
  'src/admin/operative/ProjectDraftsScreen.tsx': 1,
  'src/admin/operative/ProjectScheduleCalendar.tsx': 1,
  'src/admin/operative/ProjectsScreen.tsx': 1,
  'src/admin/operative/quotes/neu/Kalkulation.tsx': 1,
  'src/admin/operative/ScheduleApptEditor.tsx': 1,
  'src/admin/operative/SendQuoteDialog.tsx': 1,
  'src/admin/operative/SpellcheckTextarea.tsx': 1,
  'src/admin/personal/AbsenzDialog.tsx': 1,
  'src/admin/personal/HrReportsScreen.tsx': 1,
  'src/admin/personal/MyTimeScreen.tsx': 1,
  'src/admin/personal/NewPersonScreen.tsx': 1,
  'src/admin/personal/StaffDetailScreen.tsx': 1,
  'src/admin/system/DocumentBackupScreen.tsx': 1,
  'src/admin/system/ImportScreen.tsx': 1,
  'src/adminSite/screens/FeatureDetailDialog.tsx': 1,
  'src/adminSite/screens/MaterialCleanupScreen.tsx': 1,
  'src/adminSite/screens/RueckmeldungScreen.tsx': 1,
  'src/adminSite/screens/tabs/BexioTab.tsx': 1,
  'src/adminSite/screens/tabs/SchedulingTab.tsx': 1,
  'src/adminSite/screens/tabs/WorkflowsTab.tsx': 1,
  'src/adminSite/SicherheitDialog.tsx': 1,
  'src/api/offlineStore.ts': 1,
  'src/api/storageMigrations.ts': 1,
  'src/chat/ChatScreen.tsx': 1,
  'src/rahmen/MitarbeiterScreens.tsx': 1,
  'src/rahmen/screenRegeln.ts': 1,
  'src/screens/AbsenzenScreen.tsx': 1,
  'src/screens/ArbeitsZeitScreen.tsx': 1,
  'src/screens/HomeScreen.tsx': 1,
  'src/screens/projekte/ProjektInfosKarte.tsx': 1,
  'src/screens/projekte/ProjektUebersicht.tsx': 1,
  'src/screens/ProjekteScreen.tsx': 1,
  'src/shared/count/CountWizard.tsx': 1,
  'src/shared/HelpBubble.tsx': 1,
  'src/shared/MyTickets.tsx': 1,
  'src/shared/SupportForm.tsx': 1,
  'src/shared/WikiBot.tsx': 1,
}

function pruefeKomplexitaet(ergebnisse) {
  const ist = {}
  for (const r of ergebnisse) {
    const n = r.messages.filter(m => m.ruleId === 'complexity').length
    if (n > 0) ist[path.relative(process.cwd(), r.filePath).replaceAll('\\', '/')] = n
  }
  return pruefeZaehlung(ist, KOMPLEXITAET_BESTAND, 'Funktion(en) über der Komplexitätsgrenze')
}

// ACHTUNG, Job-NAME: der Check heisst in der CI weiterhin
// "ESLint-Gate (refs/purity/globals/no-empty) – blockierend" und nennt damit vier
// von sieben Regeln. Der Name bleibt, weil er als Required Check in der Branch
// Protection von main UND develop steht — Umbenennen laesst jeden PR auf
// "Expected" haengen, bis jemand die GitHub-Settings nachzieht. Dasselbe gilt
// beim Ruff-Gate, siehe CLAUDE.md.

const eslint = new ESLint()
const results = await eslint.lintFiles(['.'])

// Der informative Voll-Bericht kommt aus DIESEM Lauf, nicht aus einem zweiten.
//
// Bis 2026-09 lief in der CI zusaetzlich `npx eslint .`, um den vollen Bestand
// ins Job-Summary zu schreiben — ein zweiter kompletter Lint ueber denselben
// Baum, fuer Zahlen, die in `results` laengst stehen. Das kostete den Job rund
// 35 s und damit die zweite Abrechnungsminute (GitHub rundet jeden Job auf).
//
// Nur in der CI, erkennbar an GITHUB_STEP_SUMMARY: lokal soll `npm run
// lint:gate` weiter kurz antworten. Wer den vollen Bericht lokal will, hat
// `npm run lint`.
const summaryPfad = process.env.GITHUB_STEP_SUMMARY
if (summaryPfad) {
  const { appendFile } = await import('node:fs/promises')
  const formatter = await eslint.loadFormatter('stylish')
  const bericht = await formatter.format(results)
  await appendFile(
    summaryPfad,
    `## ESLint (informativ)\n\n\`\`\`\n${bericht || 'Keine Meldungen.'}\n\`\`\`\n`,
  )
}

// Zaehlung ueber den GESAMTEN Bestand — die eine Zeile, die frueher der
// informative Job lieferte. Sie steht bewusst vor dem Gate: schlaegt das Gate
// fehl, ist der Bestand trotzdem schon protokolliert.
const fehler = results.reduce((n, r) => n + r.errorCount, 0)
const warnungen = results.reduce((n, r) => n + r.warningCount, 0)
console.log(`ESLint (informativ): ${fehler} Errors, ${warnungen} Warnings im Gesamtbestand`)

const treffer = results.flatMap(r =>
  r.messages
    .filter(m => GATED.includes(m.ruleId))
    .map(m => `${r.filePath}:${m.line}:${m.column}  ${m.ruleId}  ${m.message.split('\n')[0]}`),
)
const komplexitaet = pruefeKomplexitaet(results)

if (treffer.length > 0) {
  console.error(`ESLint-Gate: ${treffer.length} Treffer in gesperrten Regeln\n`)
  for (const t of treffer) console.error('  ' + t)
  console.error(`\nGesperrte Regeln: ${GATED.join(', ')}`)
  console.error('Diese Regeln sind repo-weit sauber und sollen es bleiben.')
}
if (komplexitaet.length > 0) {
  console.error(`\nKomplexitäts-Ratchet: ${komplexitaet.length} Abweichung(en)\n`)
  for (const k of komplexitaet) console.error('  ' + k)
}
if (treffer.length > 0 || komplexitaet.length > 0) process.exit(1)

console.log(`ESLint-Gate sauber — keine Treffer in: ${GATED.join(', ')}`)
console.log('Komplexitäts-Ratchet sauber — keine Datei über ihrem Bestand')
