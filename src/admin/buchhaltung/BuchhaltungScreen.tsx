import { useState } from 'react'
import { ToastHost, useToast } from '../components/useToast'
import { BUCHHALTUNG_TITEL } from '../screenTitles'
import ChatTab from './ChatTab'
import RegelnTab from './RegelnTab'
import '../einkauf/kreditoren.css'
import './buchhaltung.css'

/**
 * «Buchhaltung» — der Buchhaltungsassistent (Modul `beleg_assistent`), Spec
 * docs/specs/buchhaltungs-chat-bexio.md Teil A. Zwei Reiter: der Chat (Belege
 * hochladen, besprechen, buchen) und die Regeln (das Wissen des Assistenten).
 * Ohne Visum: buchen darf, wer den Bereich sieht (Admin, Management).
 */

type Reiter = 'chat' | 'regeln'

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
          {(['chat', 'regeln'] as const).map(r => (
            <button key={r} type="button" aria-pressed={reiter === r} style={{ fontSize: 13 }}
                    className={`admin-btn ${reiter === r ? 'admin-btn-primary' : 'admin-btn-secondary'}`}
                    onClick={() => setReiter(r)}>
              {r === 'chat' ? 'Chat' : 'Regeln'}
            </button>
          ))}
        </div>
      </div>
      {reiter === 'chat' ? <ChatTab showToast={showToast} /> : <RegelnTab showToast={showToast} />}
      <ToastHost toast={toast} />
    </div>
  )
}
