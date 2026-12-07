// Was die App-Hülle aus dem localStorage liest: die hinterlegte Identität des
// Geräts (Mitarbeiter-id und Mandanten-Slug). Bis 2026-12 stand derselbe Zugriff
// fünfmal wörtlich in App.tsx. Die Schlüssel bleiben die aus api/storageKeys.ts —
// hier ändert sich nichts an ihnen, nur der Ort, an dem gelesen wird
// (CLAUDE.md «Breaking-Changes am Client-State»: kein neuer Key, keine neue Form).
//
// Bewusst ohne Zwischenspeicher: jeder Aufruf liest frisch, wie vorher die
// einzelnen `localStorage.getItem` — ein Login oder Abmelden in einem anderen
// Teil der App ist beim nächsten Aufruf sichtbar.
import { SK } from '../api/storageKeys'

/** id des zuletzt auf diesem Gerät angemeldeten Mitarbeiters, sonst `null`. */
export function gespeicherteUserId(): string | null {
  return localStorage.getItem(SK.AUTHORIZED_USER_ID)
}

/** Slug des hinterlegten Mandanten, sonst `''`. */
export function gespeicherterTenantSlug(): string {
  return localStorage.getItem(SK.TENANT_SLUG) ?? ''
}

/**
 * Ist das Gerät einem Mitarbeiter UND einem Mandanten zugeordnet? Dann führt
 * Abmelden und eine abgelaufene Sitzung auf den Login, sonst auf die PIN.
 */
export function hatGespeicherteIdentitaet(): boolean {
  return Boolean(gespeicherteUserId() && gespeicherterTenantSlug())
}
