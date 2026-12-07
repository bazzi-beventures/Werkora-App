import type { MouseEvent } from 'react'

// Ziel und Klick-Prüfung des Kundenlinks (CustomerLink.tsx).

/** Linksklick ohne Modifier — alles andere gehört dem Browser (neuer Tab, Fenster). */
export function isPlainClick(e: MouseEvent): boolean {
  return e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey
}

export function customerHref(customerId: string): string {
  return `#/admin/customers/${encodeURIComponent(customerId)}`
}
