import { describe, it, expect, beforeEach, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import ChatScreen from './ChatScreen'
import { cancelReport, sendMessageStream, ChatResponse } from '../api/chat'
import { UserInfo } from '../api/auth'

// WS-63: Nach dem Diktat ging der Bot direkt zum Klein-/Schmiermaterial. Merkte der
// Monteur dort, dass Stunden fehlten, kam er nicht mehr zurück: das Eingabefeld war
// ab der Zusammenfassung gesperrt, «Abbrechen» gab es erst beim Speichern-Knopf.
// «Rapport korrigieren» gibt das Gespräch frei; der Rapport bleibt beim Server.

vi.mock('../api/chat', async () => {
  const actual = await vi.importActual<typeof import('../api/chat')>('../api/chat')
  return {
    ...actual,
    sendMessageStream: vi.fn(),
    confirmReport: vi.fn(),
    cancelReport: vi.fn(),
    sendVoice: vi.fn(),
    uploadPhoto: vi.fn(),
    disambiguateMaterial: vi.fn(),
    downloadRapportPdf: vi.fn(),
    deleteOwnRapport: vi.fn(),
  }
})

const USER: UserInfo = {
  authorized_user_id: 'user-1',
  display_name: 'Kevin De Florian',
  role: 'user',
  tenant_id: 'tenant-1',
  enabled_modules: ['ai'],
  feature_flags: { kleinmaterial_prompt: { enabled: true, presets_chf: [10, 20], scope: 'per_auftrag' } },
} as unknown as UserInfo

const summary = (hours: number): ChatResponse => ({
  reply: `Rapport für Werro Winterthur, ${hours} h. So speichern?`,
  action_taken: 'confirm_pending',
  pending_summary: {
    project: 'Werro Winterthur',
    date: '18.08.2026',
    staff: [{ name: 'Kevin De Florian', hours }],
    items: [],
    art_der_arbeit: ['montage'],
  },
})

function renderChat() {
  return render(
    <ChatScreen
      displayName="Kevin De Florian"
      user={USER}
      activeNav="rapport"
      initialMessage={'Neuer Rapport für Projekt "Werro Winterthur"'}
      initialProject="Werro Winterthur"
      onNavHome={() => {}}
      onNavArbeitszeit={() => {}}
      onNavProjekte={() => {}}
      onNavProfile={() => {}}
      onLoggedOut={() => {}}
    />
  )
}

beforeEach(() => {
  localStorage.clear()
  vi.mocked(sendMessageStream).mockReset()
  vi.mocked(sendMessageStream)
    .mockImplementationOnce(async function* () { yield { type: 'result', result: summary(0) } })
    .mockImplementationOnce(async function* () { yield { type: 'result', result: summary(9) } })
})

describe('ChatScreen — Rapport korrigieren (WS-63)', () => {
  it('führt aus dem Kleinmaterial-Schritt zurück ins Gespräch, ohne den Rapport zu verwerfen', async () => {
    const user = userEvent.setup()
    renderChat()

    const korrigieren = await screen.findByRole('button', { name: /Rapport korrigieren/ })
    expect(screen.queryByRole('button', { name: 'Speichern' })).not.toBeInTheDocument()
    expect(screen.getByRole('textbox')).toBeDisabled()

    await user.click(korrigieren)

    expect(cancelReport).not.toHaveBeenCalled()
    expect(await screen.findByText(/Was soll ich ändern/)).toBeInTheDocument()
    const eingabe = screen.getByRole('textbox')
    expect(eingabe).toBeEnabled()

    await user.type(eingabe, 'Ich war von 7 bis 16 Uhr dort{Enter}')
    // Neue Zusammenfassung → die Zwischenschritte beginnen neu.
    expect(await screen.findByText(/9 h\. So speichern/)).toBeInTheDocument()
    expect(await screen.findByRole('button', { name: /Rapport korrigieren/ })).toBeInTheDocument()
    expect(sendMessageStream).toHaveBeenCalledTimes(2)
  })
})
