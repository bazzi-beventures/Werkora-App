import { afterEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '../client'
import { sendInvoice } from './invoices'
import { sendQuote } from './quotes'

// Rückfrage bei nicht hinterlegter Adresse (docs/specs/sicherheits-haertung.md §5.2).

function antwortet(...antworten: { status: number; body: unknown }[]) {
  const bodies: Record<string, unknown>[] = []
  vi.stubGlobal('fetch', vi.fn(async (_url: string, init: RequestInit) => {
    bodies.push(JSON.parse(String(init.body)))
    const { status, body } = antworten[bodies.length - 1]
    return new Response(JSON.stringify(body), { status })
  }))
  return bodies
}

const UNBEKANNT = {
  status: 409,
  body: { detail: { code: 'empfaenger_unbekannt', message: 'fremd@x.ch ist bei diesem Kunden nicht hinterlegt.' } },
}
const OK = { status: 200, body: { status: 'ok' } }
const OFFERTE = {
  quoteId: 7, recipientEmail: 'fremd@x.ch', additionalRecipients: [], ccRecipients: [],
  anhangFileIds: [], vorlageAttachmentIds: [], fotoFileIds: [],
}

afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks() })

describe('Versand an eine nicht hinterlegte Adresse', () => {
  it('fragt nicht, wenn der Server die Adresse kennt', async () => {
    const frage = vi.spyOn(window, 'confirm')
    const bodies = antwortet(OK)
    await sendInvoice(1, 'kunde@x.ch')
    expect(frage).not.toHaveBeenCalled()
    expect(bodies).toEqual([{ invoice_id: 1, recipient_email: 'kunde@x.ch', allow_other_recipient: false }])
  })

  it('sendet die Rechnung nach dem Ja ein zweites Mal, mit Bestätigung', async () => {
    const frage = vi.spyOn(window, 'confirm').mockReturnValue(true)
    const bodies = antwortet(UNBEKANNT, OK)
    await sendInvoice(1, 'fremd@x.ch')
    expect(frage).toHaveBeenCalledWith(expect.stringContaining('fremd@x.ch ist bei diesem Kunden nicht hinterlegt.'))
    expect(bodies.map(b => b.allow_other_recipient)).toEqual([false, true])
  })

  it('gilt genauso für die Offerte', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    const bodies = antwortet(UNBEKANNT, OK)
    await sendQuote(OFFERTE)
    expect(bodies.map(b => b.allow_other_recipient)).toEqual([false, true])
  })

  it('sendet nach dem Nein nichts und sagt es', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(false)
    const bodies = antwortet(UNBEKANNT)
    await expect(sendInvoice(1, 'fremd@x.ch')).rejects.toThrow('Nicht gesendet')
    expect(bodies).toHaveLength(1)
  })

  it('lässt andere Fehler durch, ohne zu fragen', async () => {
    const frage = vi.spyOn(window, 'confirm')
    antwortet({ status: 429, body: { detail: 'zu viele' } })
    await expect(sendInvoice(1, 'x@x.ch')).rejects.toBeInstanceOf(ApiError)
    expect(frage).not.toHaveBeenCalled()
  })
})
