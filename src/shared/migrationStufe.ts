import { migrationStufe, type MigrationStufe } from './migrationNotice'

// Stufe des Umzugshinweises aus der Build-Umgebung (MigrationBanner.tsx).

export function aktuelleMigrationStufe(now: Date = new Date()): MigrationStufe {
  return migrationStufe(
    now,
    import.meta.env.VITE_MIGRATION_NOTICE,
    import.meta.env.VITE_MIGRATION_DEADLINE,
  )
}
