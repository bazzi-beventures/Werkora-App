// @vitest-environment node
import { describe, expect, it } from 'vitest'
import type { UserInfo } from '../api/auth'
import {
  hilfeBlase, nextScreenAfterLogin, showFerienantraege, startScreen, zurueckAufHome,
} from './screenRegeln'

// Die Modul-Wächter und Startregeln der App-Hülle — bis 2026-12 nur über die
// gerenderte App erreichbar (App.boot/App.zurueck testen den Übergang, nicht
// jede Regel).

function user(overrides: Partial<UserInfo> = {}): UserInfo {
  return {
    authorized_user_id: 'u1',
    username: 'monteur',
    display_name: 'Monteur',
    email: null,
    staff_id: 's1',
    staff_name: 'Monteur',
    tenant_id: 't1',
    role: 'mitarbeiter',
    consent_version: '1',
    consent_required: false,
    enabled_modules: [],
    ...overrides,
  }
}

const PROJEKT = { id: 'p1', name: 'Dach' }

describe('startScreen / nextScreenAfterLogin', () => {
  it('schickt Admin-Rollen ins Dashboard, alle anderen auf die Startseite', () => {
    expect(startScreen(user({ role: 'admin' }))).toBe('admin')
    expect(startScreen(user({ role: 'superadmin' }))).toBe('admin')
    expect(startScreen(user())).toBe('home')
  })

  it('stellt die fällige Datenschutz-Zustimmung vor alles', () => {
    expect(nextScreenAfterLogin(user({ consent_required: true, role: 'admin' }))).toBe('consent')
    expect(nextScreenAfterLogin(user({ role: 'admin' }))).toBe('admin')
  })
})

describe('showFerienantraege', () => {
  it('nur mit Entscheidungsrecht, HR-Modul und ohne Admin-Rolle', () => {
    expect(showFerienantraege(user({ absence_approver: true, enabled_modules: ['hr'] }))).toBe(true)
    expect(showFerienantraege(user({ absence_approver: true }))).toBe(false)
    expect(showFerienantraege(user({ enabled_modules: ['hr'] }))).toBe(false)
    expect(showFerienantraege(user({ absence_approver: true, enabled_modules: ['hr'], role: 'admin' }))).toBe(false)
  })
})

describe('zurueckAufHome', () => {
  it('greift nicht auf PIN, Login, ohne Konto und bei offener MFA-Bestätigung', () => {
    expect(zurueckAufHome('pin', user(), null)).toBe(false)
    expect(zurueckAufHome('login', user(), null)).toBe(false)
    expect(zurueckAufHome('rapport', null, null)).toBe(false)
    const betreiber = user({ role: 'superadmin', mfa: { pflicht: true, bestaetigt: false, methode: null } })
    expect(zurueckAufHome('rapport', betreiber, null)).toBe(false)
  })

  it('lässt Masken ohne Wächter immer durch', () => {
    for (const s of ['home', 'profile', 'inventur', 'consent', 'admin'] as const) {
      expect(zurueckAufHome(s, user({ role: 'user_light' }), null)).toBe(false)
    }
  })

  it('verlangt das Modul der Maske', () => {
    expect(zurueckAufHome('arbeitszeit', user(), null)).toBe(true)
    expect(zurueckAufHome('arbeitszeit', user({ enabled_modules: ['timekeeping'] }), null)).toBe(false)
    expect(zurueckAufHome('absenzen', user(), null)).toBe(true)
    expect(zurueckAufHome('bericht', user({ enabled_modules: ['hr'] }), null)).toBe(false)
    expect(zurueckAufHome('lieferschein', user(), null)).toBe(true)
    expect(zurueckAufHome('news', user({ enabled_modules: ['newsletter'] }), null)).toBe(false)
    expect(zurueckAufHome('offerten', user({ enabled_modules: ['quotes'] }), null)).toBe(false)
    expect(zurueckAufHome('ferienantraege', user(), null)).toBe(true)
  })

  it('hält user_light von Projekten, Rapport, Offerten und Roadmap fern', () => {
    const light = user({ role: 'user_light', enabled_modules: ['ai', 'quotes', 'feature_requests'] })
    for (const s of ['projekte', 'projektEntwurf', 'rapport', 'offerten', 'roadmap'] as const) {
      expect(zurueckAufHome(s, light, null), s).toBe(true)
    }
    expect(zurueckAufHome('projekte', user(), null)).toBe(false)
    expect(zurueckAufHome('roadmap', user({ enabled_modules: ['feature_requests'] }), null)).toBe(false)
  })

  it('Chat-Rapport nur mit KI-Modul', () => {
    expect(zurueckAufHome('rapport', user(), null)).toBe(true)
    expect(zurueckAufHome('rapport', user({ enabled_modules: ['ai'] }), null)).toBe(false)
  })

  it('Offline-Formular: ohne Projekt kein Wächter-Fall, sonst KI-Modul und Formular-Freigabe', () => {
    const ki = user({ enabled_modules: ['ai'] })
    expect(zurueckAufHome('rapportOffline', ki, null)).toBe(false)
    expect(zurueckAufHome('rapportOffline', ki, PROJEKT)).toBe(true)
    const frei = user({
      enabled_modules: ['ai'],
      feature_flags: { rapport_offline_formular: { enabled: true } },
    })
    expect(zurueckAufHome('rapportOffline', frei, PROJEKT)).toBe(false)
    // Rapport-Bot ausgeschaltet: das Formular ist der einzige Weg, also offen.
    const botAus = user({ enabled_modules: ['ai'], feature_flags: { rapport_bot: { enabled: false } } })
    expect(zurueckAufHome('rapportOffline', botAus, PROJEKT)).toBe(false)
    expect(zurueckAufHome('rapportOffline', { ...frei, role: 'user_light' }, PROJEKT)).toBe(true)
  })
})

describe('hilfeBlase', () => {
  const alles = user({
    enabled_modules: ['help_bot', 'support', 'supplier_wiki', 'feature_requests'],
    feature_flags: { help_bot_pwa: { enabled: true }, support_pwa: { enabled: true } },
  })

  it('steht auf Mitarbeiter-Masken mit allen vier Reitern', () => {
    expect(hilfeBlase(alles, 'home')).toEqual({
      showHelp: true, showSupport: true, showWiki: true, showWishes: true,
    })
  })

  it('fehlt auf Anmelde-Masken, im Admin-Bereich, im Rapport-Chat und ohne Konto', () => {
    for (const s of ['loading', 'login', 'pin', 'consent', 'admin', 'rapport'] as const) {
      expect(Object.values(hilfeBlase(alles, s)).some(Boolean), s).toBe(false)
    }
    expect(Object.values(hilfeBlase(null, 'home')).some(Boolean)).toBe(false)
  })

  it('Hilfe und Support brauchen Modul UND Flag, Wünsche nicht für user_light', () => {
    const ohneFlags = { ...alles, feature_flags: {} }
    expect(hilfeBlase(ohneFlags, 'home')).toMatchObject({ showHelp: false, showSupport: false, showWiki: true })
    expect(hilfeBlase({ ...alles, role: 'user_light' }, 'home').showWishes).toBe(false)
  })
})
