import { useRef } from 'react'
import { projectFileUrl } from '../../api/projectFiles'
import { FileThumb } from '../../shared/FileThumb'
import { selectBaseName } from '../../shared/selectBaseName'
import { DownloadIcon } from '../../shared/DownloadIcon'
import { formatDateTime } from '../../shared/datetime'
import { LIEFERSCHEIN_FILE_ACCEPT, PROJECT_FILE_ACCEPT } from '../../shared/projectFileTypes'
import { CATEGORY_LABELS, type ProjectFile } from '../../shared/projectDetail/types'
import { SCOPE } from './useProjektDetail'
import { type FileCategory, LIEFERSCHEIN_CATEGORY, type ProjektDateien } from './useProjektDateien'

// Die beiden Datei-Karten im Projekt-Detail der Monteur-App («Dokumente & Fotos» und
// «Lieferscheine») — aus ProjekteScreen.tsx gezogen (tech-schulden-2026-12.md §6
// Charge U Punkt 3).

// Der Lieferschein fehlt hier bewusst: er hat eine eigene Karte mit eigenem
// Hochladen-Knopf (siehe LIEFERSCHEIN_CATEGORY), analog zum Teilordner
// "Lieferschein" im Reiter Lieferantendokumente der Admin-Ansicht.
const FILE_CATEGORIES: { key: FileCategory; label: string }[] = [
  { key: 'fotos', label: 'Fotos' },
  { key: 'masse', label: 'Masse' },
  // Ausgefülltes Papier-Rapport-Blatt direkt auf der Baustelle abfotografieren,
  // statt es zurückzutragen. Landet im Rapporte-Tab des Projektleiters.
  { key: 'rapport', label: 'Rapport' },
  { key: 'sonstiges', label: 'Sonstiges' },
]

// Deklaration statt Fehlversuch (docs/specs/offline-modus.md §4.1): was offline
// nicht geht, ist ausgegraut und sagt warum. Der teure Fall ist der Upload —
// ein offline aufgenommenes Foto ging bis hierher kommentarlos verloren (der
// Upload läuft sofort, ohne Puffer). Ein IndexedDB-Puffer ist Ausbaustufe 2;
// bis dahin beseitigt das Sperren den stillen Verlust sofort.
const OFFLINE_UPLOAD_HINT = 'Hochladen braucht eine Internetverbindung.'
const OFFLINE_DOWNLOAD_HINT = 'Herunterladen braucht eine Internetverbindung.'

interface ZeileProps {
  f: ProjectFile
  projectId: string
  online: boolean
  dateien: ProjektDateien
  showCategory?: boolean
}

// Eine Datei-Zeile (Icon, Download-Link, Kategorie/Datum, Umbenennen) —
// identisch in beiden Karten. In der Lieferschein-Karte bleibt die Kategorie
// weg: sie stünde unter jeder Zeile derselben Karte.
function DateiZeile({ f, projectId, online, dateien, showCategory = true }: ZeileProps) {
  const { renamingFileId, setRenamingFileId, renameValue, setRenameValue } = dateien
  return (
    <div className="projekte-detail-row" style={{ alignItems: 'center' }}>
      {/* Fotos als Miniatur (kleinkorrekturen-2026-10.md §1) — ohne Vorschau beim
          Überfahren, die gibt es auf dem Handy nicht. Offline kein Bild: die
          Datei liegt beim Server, nicht im Lesepaket. */}
      <FileThumb
        url={f.storage_path && online ? projectFileUrl(SCOPE, projectId, f.id) : null}
        mimeType={f.mime_type}
        filename={f.filename}
        iconSize={16}
      />
      {renamingFileId === f.id ? (
        <span className="projekte-detail-value" style={{ flex: 1, display: 'flex', gap: 6, alignItems: 'center' }}>
          <input
            autoFocus
            aria-label="Neuer Dateiname"
            value={renameValue}
            onFocus={e => selectBaseName(e.currentTarget)}
            onChange={e => setRenameValue(e.target.value)}
            onKeyDown={e => {
              if (e.key === 'Enter') { e.preventDefault(); void dateien.rename(f.id) }
              if (e.key === 'Escape') setRenamingFileId(null)
            }}
            style={{ flex: 1, minWidth: 0, padding: '6px 8px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border)', fontSize: 13, background: 'var(--surface, #fff)', color: 'var(--text)' }}
          />
          <button type="button" className="projekte-kontakt-link-btn" style={{ fontSize: 12 }} onClick={() => void dateien.rename(f.id)}>✓</button>
          <button type="button" className="projekte-kontakt-link-btn" style={{ fontSize: 12 }} onClick={() => setRenamingFileId(null)}>✕</button>
        </span>
      ) : (
        <span className="projekte-detail-value" style={{ flex: 1 }}>
          {f.storage_path && online
            ? <a href={projectFileUrl(SCOPE, projectId, f.id)} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--accent)', textDecoration: 'none' }}>{f.filename}</a>
            : f.filename
          }
          <span style={{ display: 'block', fontSize: 11, color: 'var(--text-muted, #888)', marginTop: 1 }}>
            {showCategory && f.category && CATEGORY_LABELS[f.category] ? `${CATEGORY_LABELS[f.category]} · ` : ''}{formatDateTime(f.created_at)}
          </span>
        </span>
      )}
      {/* Der Dateiname öffnet nur — Fotos/PDFs liefert der Proxy `inline` aus.
          Zum Speichern braucht es `?download=1` (erzwingt `attachment`).
          Offline ist der Knopf gesperrt statt in einen leeren Tab zu führen:
          die Datei liegt beim Server, nicht im Lesepaket (Spec §4.1). */}
      {renamingFileId !== f.id && f.storage_path && (
        online ? (
          <a
            href={projectFileUrl(SCOPE, projectId, f.id, { download: true })}
            download={f.filename}
            className="projekte-kontakt-link-btn"
            style={{ fontSize: 12, display: 'inline-flex', alignItems: 'center' }}
            title="Herunterladen"
            aria-label={`${f.filename} herunterladen`}
          >
            <DownloadIcon />
          </a>
        ) : (
          <span
            className="projekte-kontakt-link-btn"
            style={{ fontSize: 12, display: 'inline-flex', alignItems: 'center', opacity: 0.4 }}
            title={OFFLINE_DOWNLOAD_HINT}
            aria-label={`${f.filename} herunterladen — offline nicht möglich`}
            aria-disabled="true"
          >
            <DownloadIcon />
          </span>
        )
      )}
      {renamingFileId !== f.id && (
        <button
          type="button"
          className="projekte-kontakt-link-btn"
          style={{ fontSize: 12 }}
          title="Umbenennen"
          onClick={() => { setRenamingFileId(f.id); setRenameValue(f.filename) }}
        >
          ✏️
        </button>
      )}
    </div>
  )
}

interface Props {
  files: ProjectFile[]
  projectId: string
  online: boolean
  dateien: ProjektDateien
}

export function DateienKarten({ files, projectId, online, dateien }: Props) {
  const fileInputRef = useRef<HTMLInputElement>(null)
  // Eigener Input für die Lieferschein-Karte: die Kategorie steckt im Aufruf, nicht
  // im State — ein gemeinsamer Input müsste uploadCategory vor dem Klick umsetzen
  // und läse beim Change-Event womöglich noch den alten Wert.
  const lieferscheinInputRef = useRef<HTMLInputElement>(null)
  const { uploading, uploadError, uploadCategory } = dateien
  // Lieferscheine bekommen eine eigene Karte — die Sammelliste zeigt den Rest.
  const lieferscheine = files.filter(f => f.category === LIEFERSCHEIN_CATEGORY)
  const otherFiles = files.filter(f => f.category !== LIEFERSCHEIN_CATEGORY)
  const zeile = (f: ProjectFile, showCategory = true) => (
    <DateiZeile key={f.id} f={f} projectId={projectId} online={online} dateien={dateien} showCategory={showCategory} />
  )

  return (
    <>
      {/* Dokumente & Fotos */}
      <div className="projekte-detail-card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, gap: 8 }}>
          <div className="projekte-detail-title" style={{ margin: 0 }}>Dokumente & Fotos</div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <select
              value={uploadCategory}
              onChange={e => dateien.setUploadCategory(e.target.value as FileCategory)}
              disabled={uploading}
              aria-label="Kategorie"
              style={{ fontSize: 12, padding: '5px 8px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border)', background: 'var(--surface, #fff)', color: 'var(--text)' }}
            >
              {FILE_CATEGORIES.map(c => (
                <option key={c.key} value={c.key}>{c.label}</option>
              ))}
            </select>
            <input
              ref={fileInputRef}
              type="file"
              accept={PROJECT_FILE_ACCEPT}
              multiple
              aria-label="Datei hochladen"
              style={{ display: 'none' }}
              onChange={e => dateien.upload(e, uploadCategory)}
            />
            <button
              type="button"
              className="projekte-kontakt-link-btn"
              style={{ fontSize: 12 }}
              disabled={uploading || !online}
              title={online ? undefined : OFFLINE_UPLOAD_HINT}
              onClick={() => fileInputRef.current?.click()}
            >
              {uploading ? 'Lädt…' : '+ Hochladen'}
            </button>
          </div>
        </div>
        {!online && <div className="projekte-offline-hint">{OFFLINE_UPLOAD_HINT}</div>}
        {uploadError && !uploadError.lieferschein && (
          <div role="alert" className="projekte-offline-hint" style={{ color: 'var(--accent-red)' }}>{uploadError.text}</div>
        )}
        {otherFiles.length === 0 && (
          <div className="projekte-detail-empty">Noch keine Dateien hochgeladen.</div>
        )}
        {otherFiles.map(f => zeile(f))}
      </div>

      {/* Lieferscheine — derselbe Teilordner wie im Reiter Lieferantendokumente
          der Admin-Ansicht, damit der Monteur den vom Büro abgelegten
          Lieferschein auf der Baustelle dabeihat (und den eigenen dort ablegt,
          wo er ihn sucht). Eigene Karte statt einer Zeile in der Sammelliste:
          sonst verschwindet er zwischen den Baustellenfotos. */}
      <div className="projekte-detail-card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, gap: 8 }}>
          <div className="projekte-detail-title" style={{ margin: 0 }}>Lieferscheine</div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <input
              ref={lieferscheinInputRef}
              type="file"
              accept={LIEFERSCHEIN_FILE_ACCEPT}
              multiple
              aria-label="Lieferschein hochladen"
              // Direkt die Kamera: der Lieferschein liegt auf der Baustelle
              // in der Hand, nicht in der Galerie.
              capture="environment"
              style={{ display: 'none' }}
              onChange={e => dateien.upload(e, LIEFERSCHEIN_CATEGORY)}
            />
            <button
              type="button"
              className="projekte-kontakt-link-btn"
              style={{ fontSize: 12 }}
              disabled={uploading || !online}
              title={online ? undefined : OFFLINE_UPLOAD_HINT}
              onClick={() => lieferscheinInputRef.current?.click()}
            >
              {uploading ? 'Lädt…' : '+ Lieferschein'}
            </button>
          </div>
        </div>
        {uploadError?.lieferschein && (
          <div role="alert" className="projekte-offline-hint" style={{ color: 'var(--accent-red)' }}>{uploadError.text}</div>
        )}
        {lieferscheine.length === 0 && (
          <div className="projekte-detail-empty">Noch kein Lieferschein vorhanden.</div>
        )}
        {lieferscheine.map(f => zeile(f, false))}
      </div>
    </>
  )
}
