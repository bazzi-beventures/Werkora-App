// Globales Vitest-Setup für alle Testdateien (siehe vite.config.ts → test.setupFiles).
//
// Standard ist jsdom: jede Datei bekommt ein frisch aufgebautes DOM — der grösste
// Posten der Vitest-Laufzeit (docs/specs/ci-pipeline.md §6). Reine Logik-Tests ohne
// DOM-Bezug laufen deshalb mit `// @vitest-environment node` in der ersten Zeile;
// dort gibt es kein `window`, und der DOM-Teil des Setups (Storage-, IndexedDB- und
// matchMedia-Polyfills, React-cleanup) wird gar nicht erst geladen.
if (typeof window !== 'undefined') {
  await import('./setupDom')
}

// Macht die Datei für TypeScript zum Modul — erst dann ist `await` oben erlaubt.
export {}
