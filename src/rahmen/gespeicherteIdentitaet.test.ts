import { beforeEach, describe, expect, it } from 'vitest'
import { SK } from '../api/storageKeys'
import {
  gespeicherterTenantSlug, gespeicherteUserId, hatGespeicherteIdentitaet,
} from './gespeicherteIdentitaet'

// Die Hülle liest dieselben Schlüssel wie vor dem Schnitt (api/storageKeys.ts) —
// ein umbenannter Key hiesse für jedes Gerät «abgemeldet» und PIN statt Login.

beforeEach(() => localStorage.clear())

describe('gespeicherteIdentitaet', () => {
  it('liest die Schlüssel aus storageKeys, frisch bei jedem Aufruf', () => {
    expect(gespeicherteUserId()).toBeNull()
    expect(gespeicherterTenantSlug()).toBe('')
    localStorage.setItem(SK.AUTHORIZED_USER_ID, 'u1')
    localStorage.setItem(SK.TENANT_SLUG, 'gehlhaar')
    expect(gespeicherteUserId()).toBe('u1')
    expect(gespeicherterTenantSlug()).toBe('gehlhaar')
  })

  it('zählt als Identität nur Mitarbeiter UND Mandant', () => {
    expect(hatGespeicherteIdentitaet()).toBe(false)
    localStorage.setItem(SK.AUTHORIZED_USER_ID, 'u1')
    expect(hatGespeicherteIdentitaet()).toBe(false)
    localStorage.setItem(SK.TENANT_SLUG, '')
    expect(hatGespeicherteIdentitaet()).toBe(false)
    localStorage.setItem(SK.TENANT_SLUG, 'gehlhaar')
    expect(hatGespeicherteIdentitaet()).toBe(true)
  })
})
