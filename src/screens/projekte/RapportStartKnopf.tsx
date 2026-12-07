import { RAPPORT_CLOCK_IN_HINT, RAPPORT_CLOCK_IN_TITLE } from '../../shared/rapportClockIn'
import type { RapportSperrgrund } from './rapportRegeln'

// Rapport erstellen — gesperrt aus drei Gründen (siehe rapportSperrgrund): keine
// angenommene Offerte des Projekts (Feature rapport_offerten_annahme_pflicht), kein
// laufender Stempel (Feature rapport_nur_eingestempelt) oder kein Netz ohne
// Offline-Formular. Die Durchsetzung der ersten beiden liegt im Backend: der
// Rapport-Chat lehnt ebenso ab, auch wenn das Projekt frei im Gespräch gewählt wird.
//
// Ohne Netz UND mit Feature `rapport_offline_formular` führt derselbe Knopf ins
// Formular statt in den Chat (§4.5.2). Ein zweiter Knopf «Rapport ohne Chat» ist
// bewusst nicht vorgesehen: der Grund fürs Formular ist das fehlende Netz, nicht die
// Vorliebe. Aus ProjekteScreen.tsx gezogen (tech-schulden-2026-12.md §6 Charge U
// Punkt 3).

interface Props {
  sperrgrund: RapportSperrgrund
  offlineWeg: boolean
  onClick: () => void
}

export function RapportStartKnopf({ sperrgrund, offlineWeg, onClick }: Props) {
  return (
    <>
      <button
        type="button"
        onClick={onClick}
        disabled={sperrgrund !== null}
        title={
          sperrgrund === 'offerte' ? 'Offerte noch nicht angenommen'
            : sperrgrund === 'stempel' ? RAPPORT_CLOCK_IN_TITLE
              : sperrgrund === 'offline' ? 'Keine Internetverbindung'
                : undefined
        }
        style={{
          width: '100%',
          padding: '14px 16px',
          marginBottom: sperrgrund ? 6 : 12,
          borderRadius: 12,
          border: 'none',
          background: sperrgrund ? 'var(--surface-2, #d4d4d8)' : 'var(--accent)',
          color: sperrgrund ? 'var(--text-muted, #71717a)' : '#fff',
          fontSize: 15,
          fontWeight: 600,
          cursor: sperrgrund ? 'not-allowed' : 'pointer',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 8,
          boxShadow: sperrgrund ? 'none' : '0 2px 8px rgba(0,0,0,0.12)',
        }}
      >
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
          <polyline points="14 2 14 8 20 8"/>
          <line x1="12" y1="11" x2="12" y2="17"/>
          <line x1="9" y1="14" x2="15" y2="14"/>
        </svg>
        {offlineWeg ? 'Rapport ohne Netz erfassen' : 'Rapport erstellen'}
      </button>
      {sperrgrund && (
        <div style={{ marginBottom: 12, fontSize: 13, color: 'var(--text-muted, #71717a)', textAlign: 'center' }}>
          {sperrgrund === 'offerte' ? (
            <>
              Die Offerte für dieses Projekt ist noch nicht angenommen. Der Rapport ist
              möglich, sobald der Kunde oder der Projektleiter sie angenommen hat.
            </>
          ) : sperrgrund === 'offline' ? (
            <>
              Der Rapport-Chat braucht eine Internetverbindung. Sobald du wieder
              Empfang hast, geht es hier weiter.
            </>
          ) : RAPPORT_CLOCK_IN_HINT}
        </div>
      )}
    </>
  )
}
