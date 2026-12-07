// Push-Meldungen und Sprünge von aussen (Info-Mail, angetippte Benachrichtigung),
// aus App.tsx gezogen (Charge U Punkt 3). Muss in App.tsx VOR useZurueckKnopf
// stehen: die Kaltstart-Effekte hier entfernen den Hash per replaceState, bevor
// dort der erste Verlaufseintrag gepusht wird.
import { useCallback, useEffect, useState } from 'react'
import { captureDeepLink, rememberDeepLink } from '../shared/deepLink'

export interface PushMeldung { title: string; body: string }

export function usePushMeldungen() {
  const [pushMsg, setPushMsg] = useState<PushMeldung | null>(null)

  // Push-Nachricht vom Service Worker → In-App-Banner (App war offen oder im
  // Hintergrund). Der SW postet {type:'push', title, body, url}.
  useEffect(() => {
    if (!('serviceWorker' in navigator)) return
    const onMsg = (e: MessageEvent) => {
      if (e.data?.type === 'push') {
        setPushMsg({ title: e.data.title || 'Mitteilung', body: e.data.body || '' })
        // Trägt die Meldung eine bekannte Adresse, wird sie zum Weg statt zur
        // blossen Ansage. Alles Unbekannte (der Normalfall `/`) bleibt ein
        // Banner — `rememberDeepLink` gibt dann `false` zurück und ändert nichts.
        if (typeof e.data.url === 'string') rememberDeepLink(e.data.url)
      }
    }
    navigator.serviceWorker.addEventListener('message', onMsg)
    return () => navigator.serviceWorker.removeEventListener('message', onMsg)
  }, [])

  // Cold-Start: App wurde über den Button einer Info-Mail geöffnet
  // (#/admin/projects/<id>/<tab>). Der Sprung wird gemerkt und von AdminApp
  // abgeholt, sobald die Admin-App steht — dazwischen liegt im Zweifel ein
  // ganzer Login. Siehe shared/deepLink.ts.
  useEffect(() => {
    captureDeepLink()
  }, [])

  // Cold-Start: App wurde durch Antippen einer Benachrichtigung geöffnet,
  // die Nachricht steckt im URL-Hash (#notif=...). Anzeigen und Hash entfernen.
  useEffect(() => {
    const m = window.location.hash.match(/notif=([^&]+)/)
    if (!m) return
    try {
      const p = JSON.parse(decodeURIComponent(m[1]))
      setPushMsg({ title: p.title || 'Mitteilung', body: p.body || '' })
      // Wie bei offener App (oben): eine bekannte Adresse wird zum Sprung.
      // Bis 20261102 fehlte das hier — wer die Push bei geschlossener App
      // antippte, landete auf der Startseite statt am Ziel
      // (docs/specs/kennzahlen-assistent.md B8).
      if (typeof p.url === 'string') rememberDeepLink(p.url)
    } catch { /* ignore */ }
    history.replaceState(null, '', window.location.pathname + window.location.search)
  }, [])

  const schliessePush = useCallback(() => setPushMsg(null), [])

  return { pushMsg, schliessePush }
}
