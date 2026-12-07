import { useState } from 'react'
import { WerkoraMark } from './WerkoraMark'

// Tenant-aware logo: shows company logo if available, else the Werkora mark.
// Der Rückfall ist kein Platzhalter mehr, sondern die Produktmarke: auf
// app.werkora.ch ist genau das der erste Eindruck, bevor der Mandant bekannt
// ist (siehe docs/specs/werkora-domain-app-einstieg.md, P4).
//
// Stand bis 2026-12 in App.tsx; die Anmelde-Screens holten es von dort und
// zogen damit im Test die ganze App mit.
export function TenantLogo({ logoUrl }: { logoUrl: string }) {
  const [imgError, setImgError] = useState(false)
  if (logoUrl && !imgError) {
    return (
      <div className="auth-logo-img">
        <img src={logoUrl} alt="Firmenlogo" onError={() => setImgError(true)} />
      </div>
    )
  }
  return (
    <div className="auth-logo">
      <WerkoraMark title="Werkora" />
    </div>
  )
}
