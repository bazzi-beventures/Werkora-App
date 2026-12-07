// Erscheinung der App: Farbschema und das Branding des Mandanten (Logo hell/dunkel,
// Name, Kanton). Aus App.tsx gezogen (Charge U Punkt 3).
import { useCallback, useEffect, useState } from 'react'
import { getTenantInfo, type TenantInfo } from '../api/auth'
import { apiUrl } from '../api/client'
import { saveBrandingSnapshot } from '../api/startSnapshot'
import { applyTenantBranding } from '../brand/tenantBranding'
import { applyTheme, loadTheme, useTheme } from '../theme'
import { gespeicherterTenantSlug, gespeicherteUserId } from './gespeicherteIdentitaet'

export function useMandantBranding() {
  const [logoUrl, setLogoUrl] = useState('')
  const [logoUrlDark, setLogoUrlDark] = useState('')
  const [tenantName, setTenantName] = useState('')
  const [canton, setCanton] = useState('ZH')
  const theme = useTheme()
  // Im Dark-Theme die weiße Logo-Variante nutzen, falls vorhanden — sonst das
  // helle Standard-Logo. Reagiert über useTheme() automatisch auf Toggles.
  const effectiveLogo = theme === 'dark' && logoUrlDark ? logoUrlDark : logoUrl

  // Steht vor dem Kaltstart in useSitzung, der das Branding aus dem Snapshot
  // setzt — dieselbe Reihenfolge wie bis 2026-12 in App.tsx.
  useEffect(() => {
    applyTheme(loadTheme())
  }, [])

  const applyBranding = useCallback((info: TenantInfo) => {
    applyTenantBranding(info)
    // logo_url ist ein relativer Proxy-Pfad (/pwa/tenant-logo?...). Das Backend
    // liegt auf anderer Origin als die PWA → absolut machen, damit <img src>
    // aufs Backend zeigt und nicht auf die PWA-Origin.
    setLogoUrl(info.logo_url ? apiUrl(info.logo_url) : '')
    setLogoUrlDark(info.logo_url_dark ? apiUrl(info.logo_url_dark) : '')
    setTenantName(info.name)
    setCanton(info.canton || 'ZH')
  }, [])

  const loadBranding = useCallback(async () => {
    const slug = gespeicherterTenantSlug()
    if (!slug) return
    try {
      const info = await getTenantInfo(slug)
      applyBranding(info)
      saveBrandingSnapshot(gespeicherteUserId(), info)
    } catch (err) {
      console.warn('[Branding] Fehler beim Laden:', err)
    }
  }, [applyBranding])

  return { effectiveLogo, tenantName, canton, applyBranding, loadBranding }
}

export type MandantBranding = ReturnType<typeof useMandantBranding>
