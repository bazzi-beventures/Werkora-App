// Die Streifen über jeder Maske: Umzug, Offline, abgelaufene Sitzung und die
// Push-Meldung. Aus App.tsx gezogen (Charge U Punkt 3) — Stil und Stapelung
// unverändert.
import { MigrationBanner, MIGRATION_STREIFEN_HOEHE } from '../shared/MigrationBanner'
import { aktuelleMigrationStufe } from '../shared/migrationStufe'
import type { PushMeldung } from './usePushMeldungen'

interface Props {
  isOffline: boolean
  sitzungAbgelaufen: boolean
  pushMsg: PushMeldung | null
  onPushSchliessen: () => void
}

export function AppBanner({ isOffline, sitzungAbgelaufen, pushMsg, onPushSchliessen }: Props) {
  // Der Umzugsstreifen sitzt zuoberst und schiebt die anderen Banner nach
  // unten. Er ist im normalen Build nicht vorhanden (Flag leer), dann ist der
  // Versatz 0 und alles steht wie bisher.
  const migrationStufe = aktuelleMigrationStufe()
  const migrationVersatz =
    migrationStufe === 'hinweis' || migrationStufe === 'dringend'
      ? MIGRATION_STREIFEN_HOEHE
      : 0

  return (
    <>
      <MigrationBanner />
      {isOffline && (
        <div style={{
          position: 'fixed', top: `calc(${migrationVersatz}px + env(safe-area-inset-top, 0px))`, left: '50%', transform: 'translateX(-50%)',
          width: '100%', maxWidth: 480, zIndex: 9999,
          background: '#f59e0b', color: '#1a1a1a',
          textAlign: 'center', padding: '6px 12px',
          fontSize: '0.85rem', fontWeight: 600,
        }}>
          Kein Internet – Offline-Modus
        </div>
      )}
      {sitzungAbgelaufen && (
        <div style={{
          position: 'fixed',
          top: `calc(${migrationVersatz + (isOffline ? 32 : 0)}px + env(safe-area-inset-top, 0px))`,
          left: '50%', transform: 'translateX(-50%)',
          width: '100%', maxWidth: 480, zIndex: 9999,
          background: 'var(--accent, #1e3a5f)', color: '#fff',
          textAlign: 'center', padding: '8px 12px',
          fontSize: '0.85rem', fontWeight: 600,
          boxShadow: '0 2px 8px rgba(0,0,0,0.25)',
        }}>
          Sitzung abgelaufen – bitte erneut anmelden.
        </div>
      )}
      {pushMsg && (
        <div style={{
          position: 'fixed',
          top: `calc(${(isOffline ? 32 : 0) + (sitzungAbgelaufen ? 40 : 0) + 8}px + env(safe-area-inset-top, 0px))`,
          left: '50%', transform: 'translateX(-50%)',
          width: 'calc(100% - 24px)', maxWidth: 448, zIndex: 9999,
          background: 'var(--accent, #1e3a5f)', color: '#fff',
          borderRadius: 12, padding: '12px 14px',
          display: 'flex', alignItems: 'flex-start', gap: 12,
          boxShadow: '0 6px 20px rgba(0,0,0,0.35)',
        }}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" width="22" height="22" style={{ flexShrink: 0, marginTop: 1 }}>
            <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
            <path d="M13.73 21a2 2 0 0 1-3.46 0" />
          </svg>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontWeight: 700, fontSize: '0.9rem' }}>{pushMsg.title}</div>
            {/* pre-line: Sammel-Push und Morgen-Briefing schicken eine Aufzählung
                mit \n. Ohne das würde daraus "• A • B • C" auf einer Zeile. */}
            {pushMsg.body && (
              <div style={{
                fontSize: '0.85rem', marginTop: 2, opacity: 0.95,
                wordBreak: 'break-word', whiteSpace: 'pre-line',
              }}>
                {pushMsg.body}
              </div>
            )}
          </div>
          <button
            onClick={onPushSchliessen}
            aria-label="Schliessen"
            style={{
              background: 'transparent', border: 'none', color: '#fff',
              fontSize: '1.3rem', lineHeight: 1, cursor: 'pointer',
              padding: '0 2px', flexShrink: 0, opacity: 0.85,
            }}
          >
            ×
          </button>
        </div>
      )}
    </>
  )
}
