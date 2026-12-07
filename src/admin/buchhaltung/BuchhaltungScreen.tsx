import { useState } from 'react'
import { useToast } from '../components/useToast'
import { ToastHost } from '../components/ToastHost'
import { BUCHHALTUNG_TITEL } from '../screenTitles'
import ChatTab from './ChatTab'
import RegelnTab from './RegelnTab'
import VerlaufTab from './VerlaufTab'
import '../einkauf/kreditoren.css'
import './buchhaltung.css'

/**
 * «Buchhaltung» — der Buchhaltungsassistent (Modul `beleg_assistent`), Spec
 * docs/specs/buchhaltungs-chat-bexio.md Teil A. Drei Reiter: der Chat (offene Belege
 * hochladen, besprechen, buchen), der Verlauf (Gebuchtes mit Suche) und die Regeln
 * (das Wissen des Assistenten).
 * Ohne Visum: buchen darf, wer den Bereich sieht (Admin, Management).
 */

type Reiter = 'chat' | 'verlauf' | 'regeln'

const REITER: { wert: Reiter; label: string }[] = [
  { wert: 'chat', label: 'Chat' },
  { wert: 'verlauf', label: 'Verlauf' },
  { wert: 'regeln', label: 'Regeln' },
]

export default function BuchhaltungScreen() {
  const { toast, showToast } = useToast()
  const [reiter, setReiter] = useState<Reiter>('chat')
  return (
    <div className="admin-page admin-page-wide">
      <div className="admin-page-header">
        <div>
          <div className="admin-page-title">{BUCHHALTUNG_TITEL}</div>
          <div className="admin-page-subtitle">Belege hochladen, mit dem Assistenten besprechen, nach bexio buchen</div>
        </div>
        <div className="kred-umschalter" role="group" aria-label="Ansicht">
          {REITER.map(r => (
            <button key={r.wert} type="button" aria-pressed={reiter === r.wert} style={{ fontSize: 13 }}
                    className={`admin-btn ${reiter === r.wert ? 'admin-btn-primary' : 'admin-btn-secondary'}`}
                    onClick={() => setReiter(r.wert)}>
              {r.label}
            </button>
          ))}
        </div>
      </div>
      {reiter === 'chat' && <ChatTab showToast={showToast} />}
      {reiter === 'verlauf' && <VerlaufTab showToast={showToast} />}
      {reiter === 'regeln' && <RegelnTab showToast={showToast} />}
      <ToastHost toast={toast} />
    </div>
  )
}
