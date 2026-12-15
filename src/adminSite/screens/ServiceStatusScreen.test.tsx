import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MigrationCard } from './ServiceStatusScreen'
import OverallBanner from './ServiceStatusBanner'
import type { HealthStatusResponse, MigrationStatus, ServiceHealth } from '../../api/serviceHealth'

function stand(over: Partial<MigrationStatus> = {}): MigrationStatus {
  return {
    status: 'aktuell',
    erwartet: 312,
    angewandt: 312,
    baseline: 310,
    fehlend: [],
    letzte: [
      { version: '20261011b_neu', applied_at: new Date().toISOString(), applied_by: 'railway:db-migrate', snapshot: 's2' },
    ],
    ...over,
  }
}

describe('MigrationCard', () => {
  it('zeigt den aktuellen Stand und den letzten Lauf', () => {
    render(<MigrationCard data={stand()} />)
    expect(screen.getByText('AKTUELL')).toBeTruthy()
    expect(screen.getByText('20261011b_neu')).toBeTruthy()
    expect(screen.getByText(/Dateien im Code eingespielt · in der Datenbank 312 Einträge, davon 310 Altbestand/)).toBeTruthy()
    expect(screen.queryByText(/Noch nicht in der Datenbank/)).toBeNull()
  })

  it('nennt ausstehende Migrationen und ordnet sie als normal nach einem Merge ein', () => {
    render(<MigrationCard data={stand({ status: 'fehlend', angewandt: 311, fehlend: ['20261012_x'] })} />)
    expect(screen.getByText('1 AUSSTEHEND')).toBeTruthy()
    expect(screen.getByText(/Noch nicht in der Datenbank: 20261012_x/)).toBeTruthy()
    expect(screen.getByText(/Kurz nach einem Merge normal/)).toBeTruthy()
  })

  it('kürzt lange Listen', () => {
    const fehlend = Array.from({ length: 7 }, (_, i) => `2026101${i}_m`)
    render(<MigrationCard data={stand({ status: 'fehlend', fehlend })} />)
    expect(screen.getByText(/\(\+2 weitere\)/)).toBeTruthy()
  })

  it('ohne Tabelle: nicht eingerichtet statt einer falschen Zahl', () => {
    render(<MigrationCard data={stand({ status: 'unbekannt', angewandt: null, baseline: null, letzte: [] })} />)
    expect(screen.getByText('NICHT EINGERICHTET')).toBeTruthy()
    expect(screen.getByText('—')).toBeTruthy()
  })
})

describe('MigrationCard Kopfzahl', () => {
  it('zählt die Dateien im Code, nicht alle Einträge der Datenbank', () => {
    render(<MigrationCard data={stand({ erwartet: 139, angewandt: 418, baseline: 311 })} />)
    expect(screen.getByText('139')).toBeTruthy()
    expect(screen.getByText(/in der Datenbank 418 Einträge, davon 311 Altbestand/)).toBeTruthy()
  })
})

function dienst(over: Partial<ServiceHealth> = {}): ServiceHealth {
  const leer = { checks: 0, ok: 0, uptime_pct: 0, avg_ms: null }
  return { latest: null, uptime_24h: leer, uptime_7d: leer, ...over }
}

function gemessen(): ServiceHealth {
  const u = { checks: 288, ok: 288, uptime_pct: 100, avg_ms: 80 }
  return dienst({
    latest: { checked_at: new Date().toISOString(), status: 'ok', response_ms: 80, http_status: 200, error: null, is_stale: false },
    uptime_24h: u, uptime_7d: u,
  })
}

describe('OverallBanner', () => {
  it('ohne jeden Messwert (Staging) nie «betriebsbereit»', () => {
    const data = { services: { railway: dienst(), supabase: dienst(), mistral: dienst() } } as HealthStatusResponse
    render(<OverallBanner data={data} />)
    expect(screen.getByText('Keine Messwerte in dieser Umgebung')).toBeTruthy()
    expect(screen.queryByText('Alle Systeme betriebsbereit')).toBeNull()
  })

  it('nennt einzelne Dienste ohne Check', () => {
    const data = { services: { railway: gemessen(), supabase: gemessen(), mistral: dienst() } } as HealthStatusResponse
    render(<OverallBanner data={data} />)
    expect(screen.getByText(/Ohne Check: Mistral/)).toBeTruthy()
  })

  it('mit Messwerten wie bisher grün', () => {
    const data = { services: { railway: gemessen(), supabase: gemessen(), mistral: gemessen() } } as HealthStatusResponse
    render(<OverallBanner data={data} />)
    expect(screen.getByText('Alle Systeme betriebsbereit')).toBeTruthy()
  })
})
