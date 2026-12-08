/**
 * Eine Datenübergabe im Detail — Checkliste, Dateien, Verlauf.
 * Spec: docs/specs/datenuebergabe.md §6.
 *
 * Herunterladen geht nur über die Betreiber-Sitzung und immer als Anhang (E9);
 * der Server markiert die Datei dabei als gesichtet. Nichts wird hier im Browser
 * geöffnet oder als Vorschau gezeigt (E10: kein Virenscan).
 */
import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { queryClient } from '../../shared/queryClient'
import { ConfirmDialog } from '../../admin/components/ConfirmDialog'
import { fmtDate, formatDateTime } from '../../admin/utils/format'
import {
  aendereDatenuebergabe, datenuebergabeDateiUrl, duLabel, groesse, istAltesExcel, ladeDatenuebergabeDetail, werText,
  LISTE_KEY, loescheDatenuebergabeDatei, oeffneDatenuebergabe, schliesseDatenuebergabe, STATUS_TEXT,
  type DatenuebergabeDetail as Detail,
} from '../../api/datenuebergabe'

const WAS_TEXT: Record<string, string> = {
  angelegt: 'Angelegt',
  upload: 'Hochgeladen',
  datei_geloescht: 'Datei gelöscht',
  geschlossen: 'Abgeschlossen',
  auto_geschlossen: 'Automatisch abgeschlossen',
  wieder_geoeffnet: 'Wieder geöffnet',
  geloescht: 'Dateien gelöscht (Frist)',
}

interface Props {
  id: string
  onBack: () => void
}

export default function DatenuebergabeDetail({ id, onBack }: Props) {
  const key = ['datenuebergabe-detail', id]
  const { data, isLoading, isError } = useQuery({ queryKey: key, queryFn: () => ladeDatenuebergabeDetail(id) }, queryClient)
  const [busy, setBusy] = useState(false)
  const [fehler, setFehler] = useState('')
  const [loeschen, setLoeschen] = useState<{ id: string; name: string } | null>(null)
  const [bearbeiten, setBearbeiten] = useState<string[] | null>(null)

  const neuLaden = async () => {
    await queryClient.invalidateQueries({ queryKey: key })
    await queryClient.invalidateQueries({ queryKey: LISTE_KEY })
  }

  async function aktion(fn: () => Promise<unknown>) {
    setBusy(true)
    setFehler('')
    try {
      await fn()
      await neuLaden()
    } catch (e) {
      setFehler(e instanceof Error ? e.message : 'Aktion fehlgeschlagen')
    } finally {
      setBusy(false)
    }
  }

  const zurueck = (
    <button type="button" className="admin-btn admin-btn-secondary" onClick={onBack}>← Alle Übergaben</button>
  )
  if (isLoading) return <div className="admin-loading"><div className="admin-spinner" /></div>
  if (isError || !data) {
    return <div className="admin-page">{zurueck}<div className="admin-form-error" role="alert">Die Übergabe liess sich nicht laden.</div></div>
  }

  const { uebergabe: u, ereignisse, kategorien } = data
  const label = (k: string) => kategorien.find(x => x.key === k)?.label ?? k

  return (
    <div className="admin-page">
      <div className="admin-page-header">
        <div>
          <div className="admin-page-title">{duLabel(u.uebergabe_no)} · {u.betrieb}</div>
          <div className="admin-page-subtitle">
            <span className={`du-status du-status-${u.status}`}>{STATUS_TEXT[u.status]}</span>
            {' '}angelegt {fmtDate(u.created_at)}, letzte Aktivität {fmtDate(u.letzte_aktivitaet)}
            {u.notiz && <> · {u.notiz}</>}
          </div>
        </div>
        <div className="du-aktionen">
          {zurueck}
          {u.status === 'offen' && (
            <button type="button" className="admin-btn admin-btn-primary" disabled={busy}
              onClick={() => { void aktion(() => schliesseDatenuebergabe(u.id)) }}>Abschliessen</button>
          )}
          {u.status === 'geschlossen' && (
            <button type="button" className="admin-btn admin-btn-secondary" disabled={busy}
              onClick={() => { void aktion(() => oeffneDatenuebergabe(u.id)) }}>Wieder öffnen</button>
          )}
        </div>
      </div>
      {fehler && <div className="admin-form-error" role="alert">{fehler}</div>}

      <section className="admin-table-wrap du-abschnitt" aria-label="Checkliste">
        <div className="du-kopf">
          <div className="admin-section-title">Checkliste</div>
          {u.status === 'offen' && bearbeiten === null && (
            <button type="button" className="admin-btn admin-btn-sm admin-btn-secondary"
              onClick={() => setBearbeiten(u.erwartet)}>Bearbeiten</button>
          )}
        </div>
        {bearbeiten !== null ? (
          <>
            <div className="du-kategorien">
              {kategorien.map(k => (
                <label key={k.key}>
                  <input type="checkbox" checked={bearbeiten.includes(k.key)}
                    onChange={e => setBearbeiten(e.target.checked ? [...bearbeiten, k.key] : bearbeiten.filter(x => x !== k.key))} />
                  {' '}{k.label}
                </label>
              ))}
            </div>
            <div className="du-kopf">
              <button type="button" className="admin-btn admin-btn-sm admin-btn-primary" disabled={busy}
                onClick={() => { void aktion(async () => { await aendereDatenuebergabe(u.id, { erwartet: bearbeiten }); setBearbeiten(null) }) }}>
                Speichern
              </button>
              <button type="button" className="admin-btn admin-btn-sm admin-btn-secondary" onClick={() => setBearbeiten(null)}>Abbrechen</button>
            </div>
          </>
        ) : u.erwartet.length === 0 ? (
          <div className="du-hinweis">Keine Checkliste — der Betrieb schickt, was er hat.</div>
        ) : (
          <ul className="du-checkliste">
            {u.erwartet.map(k => (
              <li key={k} className={u.erhalten.includes(k) ? 'du-erledigt' : undefined}>
                <span aria-hidden="true">{u.erhalten.includes(k) ? '✓' : '○'}</span> {label(k)}
                <span className="du-stand">{u.erhalten.includes(k) ? 'erhalten' : 'offen'}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <DateiTabelle detail={data} label={label} onGeladen={() => { void neuLaden() }} onLoeschen={setLoeschen} />

      <section className="admin-table-wrap du-abschnitt" aria-label="Verlauf">
        <div className="admin-section-title">Verlauf</div>
        <ul className="du-checkliste">
          {[...ereignisse].reverse().map((e, i) => (
            <li key={`${e.t}-${i}`}>
              <span className="du-neben">{formatDateTime(e.t)}</span>
              <span>{WAS_TEXT[e.was] ?? e.was}{e.detail && ` — ${e.detail}`}</span>
              <span className="du-stand">{werText(e.wer)}</span>
            </li>
          ))}
        </ul>
      </section>

      {loeschen && (
        <ConfirmDialog
          title="Datei löschen?"
          message={<>«{loeschen.name}» wird endgültig gelöscht. Der Betrieb kann sie danach neu schicken.</>}
          confirmLabel="Löschen"
          variant="danger"
          busy={busy}
          onConfirm={() => { const d = loeschen; setLoeschen(null); void aktion(() => loescheDatenuebergabeDatei(u.id, d.id)) }}
          onCancel={() => setLoeschen(null)}
        />
      )}
    </div>
  )
}

function DateiTabelle({ detail, label, onGeladen, onLoeschen }: {
  detail: Detail
  label: (k: string) => string
  onGeladen: () => void
  onLoeschen: (d: { id: string; name: string }) => void
}) {
  const { uebergabe: u, dateien } = detail
  return (
    <section className="admin-table-wrap du-abschnitt" aria-label="Dateien">
      <div className="admin-section-title">Dateien ({dateien.length})</div>
      {dateien.length === 0 ? (
        <div className="du-hinweis">{u.status === 'geloescht' ? 'Die Dateien sind nach Frist gelöscht.' : 'Noch keine Dateien.'}</div>
      ) : (
        <>
          <table className="admin-table">
            <tbody>
              {dateien.map(d => (
                <tr key={d.id}>
                  <td>
                    {/* Kurz nach dem Klick neu laden: der Server hat die Datei dann als gesichtet markiert. */}
                    <a href={datenuebergabeDateiUrl(u.id, d.id)} download={d.dateiname}
                      onClick={() => { window.setTimeout(onGeladen, 1500) }}>{d.dateiname}</a>
                    {!d.gesichtet_am && <span className="admin-badge"> neu</span>}
                    {d.hinweis && <div className="du-hinweis">{d.hinweis}</div>}
                    {istAltesExcel(d.dateiname) && (
                      <div className="du-hinweis">Altes Excel-Format: Makros beim Öffnen nicht aktivieren.</div>
                    )}
                  </td>
                  <td className="du-neben">{label(d.kategorie)}</td>
                  <td className="du-neben">{formatDateTime(d.created_at)}</td>
                  <td className="du-neben">{groesse(d.groesse_bytes)}</td>
                  <td>
                    <button type="button" className="admin-btn admin-btn-sm admin-btn-danger"
                      onClick={() => onLoeschen({ id: d.id, name: d.dateiname })}>Löschen</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="du-hinweis">
            Dateien kommen ungeprüft vom Betrieb: nur herunterladen und in der passenden Anwendung öffnen.
          </div>
        </>
      )}
    </section>
  )
}
