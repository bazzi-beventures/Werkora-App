// Langsamer Takt der Einsatzplanung für die Nebenebenen (Einsatz-Stand, Reservationen,
// Nachfass-Fälle, Skill-Pillen) — über TanStack Query statt eigenem `setInterval`
// (tech-schulden-2026-12.md §5.1, Charge S: ein Polling-Mechanismus auf der Fläche).
//
// Bis dahin liefen Einsatz-Stand und Terminwahl mit nacktem `setInterval` alle 60 s
// und hielten nie an — auch nicht im Hintergrund-Tab oder offline. Jetzt dieselben
// Regeln wie der Live-Takt der Tafel (`useVisibilityPolling`): kein Abruf bei
// verstecktem Tab und offline; beim Zurückkehren bzw. wieder online sofort einer.
//
// Warum über `enabled` und nicht über die eingebauten Manager von TanStack: der
// gemeinsame Client wird ohne Provider benutzt (queryClient.ts), `queryClient.mount()`
// läuft also nie. Damit hört der `onlineManager` nie auf `online`/`offline` (er hielte
// sich für immer online), und `refetchOnWindowFocus` feuert nie. Nur der Intervall-Tick
// liest die Sichtbarkeit selbst (`refetchIntervalInBackground: false`). Den Client
// global zu montieren, änderte das Offline-Verhalten aller Abfragen der Monteur-App
// (offline «pausiert» statt Fehler) — deshalb hier gezielt:
// `enabled: aktiv && useTaktLaeuft()`. Springt `enabled` zurück auf `true`, lädt die
// Abfrage sofort nach (sie ist mit `staleTime` 0 immer veraltet).
//
// Ein Fehler lässt die bisherigen Daten stehen (kein `retry`, siehe queryClient.ts) —
// wie vorher das stille `.catch`.
import { useSyncExternalStore } from 'react'
import { useOnline } from '../../shared/useOnline'
import { SLOW_REFRESH_MS } from './scheduleScreenModel'

export const EINSATZ_TAKT = {
  refetchInterval: SLOW_REFRESH_MS,
  refetchIntervalInBackground: false,
} as const

function abonniereSichtbarkeit(melden: () => void): () => void {
  document.addEventListener('visibilitychange', melden)
  return () => document.removeEventListener('visibilitychange', melden)
}

function istSichtbar(): boolean {
  return typeof document === 'undefined' || document.visibilityState !== 'hidden'
}

/** `true`, solange der Tab sichtbar und der Browser online ist — dann darf gepollt werden. */
export function useTaktLaeuft(): boolean {
  const sichtbar = useSyncExternalStore(abonniereSichtbarkeit, istSichtbar, () => true)
  const online = useOnline()
  return sichtbar && online
}
