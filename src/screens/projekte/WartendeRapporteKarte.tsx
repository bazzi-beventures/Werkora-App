import { MAX_DRAIN_ATTEMPTS as RAPPORT_MAX_ATTEMPTS, recordedAtLabel, type PendingRapport } from '../../api/rapportQueue'
import type { WartendeRapporte } from './useWartendeRapporte'

// Offline erfasste Rapporte, die auf Netz warten (offline-modus.md §4.5.5) — aus
// ProjekteScreen.tsx gezogen (tech-schulden-2026-12.md §6 Charge U Punkt 3). Sie
// stehen ÜBER dem Rapport-Knopf: wer gerade einen erfasst hat, soll nicht
// versehentlich einen zweiten anfangen — und ein abgelehnter Rapport braucht die
// Aufmerksamkeit vor allem anderen.

interface Props {
  wartend: WartendeRapporte
  /** Einen wartenden Rapport zurück ins Formular holen (§4.5.5). */
  onBearbeiten?: (entry: PendingRapport) => void
}

export function WartendeRapporteKarte({ wartend, onBearbeiten }: Props) {
  const { wartendeRapporte, sendeRapportId } = wartend
  return (
    <div className="projekte-detail-card offline-rapport-karte">
      <div className="projekte-detail-title">
        {wartendeRapporte.length === 1
          ? 'Ein Rapport wartet auf Verbindung'
          : `${wartendeRapporte.length} Rapporte warten auf Verbindung`}
      </div>
      {wartendeRapporte.map(r => (
        <div key={r.clientId} className="offline-rapport-karte-zeile">
          <div>
            <strong>{r.date}</strong>
            {' · '}erfasst {recordedAtLabel(r.recordedAt)}
            {r.signature && ' · unterschrieben'}
          </div>
          {r.lastError ? (
            // Nie stumm: ein abgelehnter Rapport sagt, woran es liegt.
            // Der automatische Drain fasst ihn nicht mehr an — derselbe
            // Body ergäbe dieselbe Ablehnung —, die Knöpfe unten schon.
            <div className="offline-rapport-karte-fehler">
              {r.lastError}
              {r.signature && ' — beim Bearbeiten muss der Kunde neu unterschreiben.'}
            </div>
          ) : r.attempts >= RAPPORT_MAX_ATTEMPTS ? (
            <div className="offline-rapport-karte-fehler">
              Übertragung mehrfach fehlgeschlagen — bitte dem Büro melden.
            </div>
          ) : (
            <div className="offline-rapport-karte-status">
              Geht raus, sobald du wieder Verbindung hast.
            </div>
          )}

          {/* Dieselben drei Wege für JEDEN wartenden Rapport, nicht nur
              für den abgelehnten: wer sich vertippt hat, merkt es meist,
              bevor der Upload durch ist — und stand bis dahin vor einem
              Eintrag, den er weder korrigieren noch loswerden konnte. */}
          <div className="offline-rapport-karte-aktionen">
            <button
              type="button"
              disabled={sendeRapportId !== null}
              onClick={() => void wartend.sendeJetzt(r)}
            >
              {sendeRapportId === r.clientId ? 'Sendet…' : 'Jetzt senden'}
            </button>
            {onBearbeiten && (
              <button
                type="button"
                disabled={sendeRapportId !== null}
                onClick={() => onBearbeiten(r)}
              >
                Bearbeiten
              </button>
            )}
            <button
              type="button"
              className="offline-rapport-karte-verwerfen"
              disabled={sendeRapportId !== null}
              onClick={() => void wartend.verwerfen(r)}
            >
              Verwerfen
            </button>
          </div>
        </div>
      ))}
    </div>
  )
}
