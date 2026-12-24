// Sperrbildschirm der App-Sperre fürs Büro (Beta `app_sperre`; Regeln: bueroSperre.ts).
// Er liegt ÜBER der App statt an ihrer Stelle: eine halb ausgefüllte Offerte steht nach
// dem Entsperren noch da.
import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { logout, type UserInfo } from '../api/auth'
import { ApiError, isNetworkError } from '../api/client'
import { passkeySupported } from '../auth/webauthn'
import { BetaBadge } from '../shared/BetaBadge'
import { useOnline } from '../shared/useOnline'
import { entsperreMitPasskey, entsperreMitPasswort, hatPasskeys, passkeyHier } from './bueroSperre'
import './bueroSperre.css'

interface Props {
  user: UserInfo
  onOffen: () => void
  onAbgemeldet: () => void
  /** Stempeln zeigt nichts und muss auch gehen, wenn sich ohne Netz nichts prüfen lässt. */
  onStempeln?: () => void
}

function passwortFehler(err: unknown): string {
  if (isNetworkError(err)) return 'Keine Verbindung. Das Passwort lässt sich nur mit Netz prüfen.'
  if (err instanceof ApiError) {
    if (err.message === 'passwort_falsch') return 'Passwort falsch.'
    if (err.message === 'kein_passwort') return 'Dein Konto hat kein Passwort. Bitte abmelden und neu anmelden.'
    if (err.status === 429) return 'Zu viele Versuche. Bitte warte 15 Minuten.'
  }
  return 'Das hat nicht geklappt. Bitte nochmals versuchen.'
}

export function BueroSperre({ user, onOffen, onAbgemeldet, onStempeln }: Props) {
  const konto = user.authorized_user_id
  const [passwort, setPasswort] = useState('')
  const [fehler, setFehler] = useState('')
  const [laeuft, setLaeuft] = useState(false)
  const online = useOnline()
  const flaeche = useRef<HTMLDivElement>(null)
  const gefragt = useRef(false)
  const mitPasskey = passkeySupported() && hatPasskeys(konto)

  const fingerabdruck = useCallback(async (vonSelbst: boolean) => {
    setFehler('')
    setLaeuft(true)
    try {
      await entsperreMitPasskey(konto)
      onOffen()
    } catch {
      // iOS lässt die Abfrage teils nur nach einem Fingertipp zu: dann steht der Knopf da.
      if (!vonSelbst) setFehler('Abgebrochen oder nicht erkannt. Bitte nochmals versuchen oder das Passwort nehmen.')
    } finally {
      setLaeuft(false)
    }
  }, [konto, onOffen])

  // Der Fokus steht sonst noch im Feld unter der Sperre.
  useEffect(() => { flaeche.current?.focus() }, [])

  useEffect(() => {
    if (gefragt.current || !passkeySupported() || !passkeyHier(konto)) return
    gefragt.current = true
    void fingerabdruck(true)
  }, [konto, fingerabdruck])

  async function mitPasswort(e: React.FormEvent) {
    e.preventDefault()
    setFehler('')
    setLaeuft(true)
    try {
      await entsperreMitPasswort(passwort)
      onOffen()
    } catch (err) {
      setPasswort('')
      setFehler(passwortFehler(err))
    } finally {
      setLaeuft(false)
    }
  }

  async function abmelden() {
    setLaeuft(true)
    await logout().catch(() => undefined)
    onAbgemeldet()
  }

  return createPortal(
    <div className="buero-sperre" role="dialog" aria-modal="true" aria-label="App gesperrt" ref={flaeche} tabIndex={-1}>
      <div className="auth-screen">
        <div className="auth-title">App gesperrt</div>
        <div className="auth-sub">
          Die App war länger nicht offen. Entsperre sie, um weiterzumachen. <BetaBadge />
        </div>
        {fehler && <p className="error-msg" role="alert">{fehler}</p>}
        {mitPasskey && (
          <button className="btn-primary" type="button" disabled={laeuft} onClick={() => void fingerabdruck(false)}>
            Mit Fingerabdruck oder Face ID
          </button>
        )}
        {online ? (
          <form className="buero-sperre-passwort" onSubmit={e => void mitPasswort(e)}>
            <input
              className="input" type="password" autoComplete="current-password"
              autoCapitalize="none" autoCorrect="off" spellCheck={false}
              aria-label="Passwort" placeholder="Passwort" value={passwort}
              onChange={e => setPasswort(e.target.value)}
            />
            <button className="btn-primary" type="submit" disabled={laeuft || !passwort}>Mit Passwort entsperren</button>
          </form>
        ) : (
          <p className="auth-footer">Ohne Netz geht nur der Fingerabdruck, das Passwort lässt sich nicht prüfen.</p>
        )}
        {!online && onStempeln && (
          <button className="btn-secondary" type="button" onClick={onStempeln}>Arbeitszeit stempeln</button>
        )}
        <button className="btn-secondary" type="button" disabled={laeuft} onClick={() => void abmelden()}>Abmelden</button>
      </div>
    </div>,
    document.body,
  )
}
