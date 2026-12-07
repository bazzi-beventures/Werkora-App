import { mapsUrl } from '../../shared/mapsLink'
import type { MonteurProject } from '../../shared/projectDetail/types'
import { type KundenEmail, OFFLINE_EMAIL_HINT } from './useKundenEmail'

// Projektinfos im Projekt-Detail der Monteur-App — aus ProjekteScreen.tsx gezogen
// (tech-schulden-2026-12.md §6 Charge U Punkt 3). Adressen sind Kartenlinks —
// antippen führt direkt in die Navigation, statt die Adresse abzutippen. Die
// Kundenadresse steht nur dann zusätzlich da, wenn sie sich von der Objektadresse
// unterscheidet.

// Adresse als Kartenlink. Fällt auf reinen Text zurück, wenn nichts Brauchbares
// drinsteht — ein toter Maps-Link wäre schlimmer als gar keiner.
function MapsAddress({ address }: { address: string }) {
  const href = mapsUrl(address)
  if (!href) return <>{address}</>
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`${address} in Google Maps öffnen`}
      style={{
        color: 'var(--accent)', textDecoration: 'none',
        display: 'inline-flex', alignItems: 'center', gap: 6,
      }}
    >
      <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2" style={{ flexShrink: 0 }}>
        <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/>
        <circle cx="12" cy="10" r="3"/>
      </svg>
      {address}
    </a>
  )
}

interface Props {
  selected: MonteurProject
  online: boolean
  email: KundenEmail
}

export function ProjektInfosKarte({ selected, online, email }: Props) {
  const { emailDraft, setEmailDraft, emailEditing, setEmailEditing, savingEmail, emailError, setEmailError } = email
  const objectAddress = selected.object_address || selected.customer?.object_address || null
  const customerAddress = selected.customer?.address || null
  const showCustomerAddress = !!customerAddress
    && customerAddress.trim() !== (objectAddress ?? '').trim()
  const customerEmail = (selected.customer?.email ?? '').trim()
  // Eingabefeld statt Anzeige: entweder es gibt noch keine Adresse, oder
  // der Monteur hat «Ändern» gedrückt. Ohne Kundenzeile am Projekt
  // (Skeleton) entfällt die Zeile ganz — es gäbe nichts, woran die
  // Adresse hängen könnte, und der Server wiese sie mit 400 ab.
  const emailInputOpen = !customerEmail || emailEditing
  return (
    <div className="projekte-detail-card">
      <div className="projekte-detail-title">Projektinfos</div>
      {(selected.customer?.billing_name || selected.customer?.name) && (
        <div className="projekte-detail-row">
          <span className="projekte-detail-label">Kunde</span>
          <span className="projekte-detail-value">{selected.customer?.billing_name || selected.customer?.name}</span>
        </div>
      )}
      {/* Kunden-E-Mail — die einzige Zeile dieser Karte, die man
          beschreiben kann (Spec docs/specs/kunden-email-erfassen.md).
          Bei vielen Kunden fehlt die Adresse, und der Einsatz ist die
          Gelegenheit, sie zu bekommen: der Monteur steht neben dem
          Kunden. Im Rapport-Chat wird bewusst NICHT danach gefragt —
          dort ist sie eine Frage zu viel; hier ist sie ein Feld, das man
          ausfüllt, wenn man die Angabe gerade hat. */}
      {selected.customer && (
        <div className="projekte-detail-row">
          <span className="projekte-detail-label">Kunden-E-Mail</span>
          <span className="projekte-detail-value" style={{ flex: 1, minWidth: 0 }}>
            {emailInputOpen ? (
              <>
                <span style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                  <input
                    type="email"
                    inputMode="email"
                    autoCapitalize="off"
                    autoCorrect="off"
                    spellCheck={false}
                    aria-label="Kunden-E-Mail"
                    placeholder="name@firma.ch"
                    value={emailDraft}
                    disabled={savingEmail || !online}
                    onChange={e => { setEmailDraft(e.target.value); setEmailError(null) }}
                    onKeyDown={e => {
                      if (e.key === 'Enter') { e.preventDefault(); void email.save() }
                      if (e.key === 'Escape' && customerEmail) { setEmailEditing(false); setEmailDraft('') }
                    }}
                    style={{ flex: 1, minWidth: 0, padding: '6px 8px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border)', fontSize: 13, background: 'var(--surface, #fff)', color: 'var(--text)' }}
                  />
                  <button
                    type="button"
                    className="projekte-kontakt-link-btn"
                    style={{ fontSize: 12 }}
                    disabled={savingEmail || !online || !emailDraft.trim()}
                    title={online ? undefined : OFFLINE_EMAIL_HINT}
                    onClick={() => void email.save()}
                  >
                    {savingEmail ? '…' : 'Speichern'}
                  </button>
                  {customerEmail && (
                    <button
                      type="button"
                      className="projekte-kontakt-link-btn"
                      style={{ fontSize: 12 }}
                      disabled={savingEmail}
                      onClick={() => { setEmailEditing(false); setEmailDraft(''); setEmailError(null) }}
                    >
                      ✕
                    </button>
                  )}
                </span>
                {emailError && (
                  <span style={{ display: 'block', fontSize: 12, color: 'var(--danger, #ef4444)', marginTop: 4 }}>
                    {emailError}
                  </span>
                )}
                {!online && !emailError && (
                  <span className="projekte-offline-hint">{OFFLINE_EMAIL_HINT}</span>
                )}
              </>
            ) : (
              <span style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                <a href={`mailto:${customerEmail}`} style={{ color: 'var(--accent)', textDecoration: 'none', minWidth: 0, overflowWrap: 'anywhere' }}>
                  {customerEmail}
                </a>
                <button
                  type="button"
                  className="projekte-kontakt-link-btn"
                  style={{ fontSize: 12 }}
                  disabled={!online}
                  title={online ? 'Adresse korrigieren' : OFFLINE_EMAIL_HINT}
                  onClick={() => { setEmailDraft(customerEmail); setEmailEditing(true) }}
                >
                  Ändern
                </button>
              </span>
            )}
          </span>
        </div>
      )}
      {selected.object_name && (
        <div className="projekte-detail-row">
          <span className="projekte-detail-label">Objekt</span>
          <span className="projekte-detail-value">{selected.object_name}</span>
        </div>
      )}
      {objectAddress && (
        <div className="projekte-detail-row">
          <span className="projekte-detail-label">Objektadresse</span>
          <span className="projekte-detail-value">
            <MapsAddress address={objectAddress} />
          </span>
        </div>
      )}
      {showCustomerAddress && (
        <div className="projekte-detail-row">
          <span className="projekte-detail-label">Kundenadresse</span>
          <span className="projekte-detail-value">
            <MapsAddress address={customerAddress} />
          </span>
        </div>
      )}
      {selected.projektleiter_name && (
        <div className="projekte-detail-row">
          <span className="projekte-detail-label">Projektleiter</span>
          <span className="projekte-detail-value">{selected.projektleiter_name}</span>
        </div>
      )}
      {!selected.customer && !selected.object_name && !objectAddress
        && !selected.projektleiter_name && (
        <div className="projekte-detail-empty">Keine weiteren Informationen eingetragen.</div>
      )}
    </div>
  )
}
