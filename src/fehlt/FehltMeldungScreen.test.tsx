import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import type { UserInfo } from '../api/auth'
import * as api from '../api/fehltMeldungen'
import * as client from '../api/client'
import FehltMeldungScreen from './FehltMeldungScreen'

const user = { authorized_user_id: 'k-2', role: 'user', enabled_modules: ['fehlt_meldung'] } as unknown as UserInfo
const m = {
  id: 'm-1', created_by_name: 'Hans', text: 'Storenmotor XY', project_id: null, projekt: null, status: 'erledigt',
  antwort: 'Ist erfasst', abgeschlossen_by_name: 'Chefin', abgeschlossen_at: '2026-12-23T09:00:00Z', created_at: '2026-12-23T08:00:00Z',
} as api.FehltMeldung

beforeEach(() => {
  vi.restoreAllMocks()
  vi.spyOn(client, 'apiFetch').mockResolvedValue([{ id: 'p-1', name: 'Muster', project_id_text: '2600559' }])
  vi.spyOn(api, 'getMeineFehltMeldungen').mockResolvedValue([m])
})

it('sendet Text und Projekt, leert das Feld und zeigt die Antwort auf frühere Meldungen', async () => {
  const melde = vi.spyOn(api, 'meldeFehlendes').mockResolvedValue(m)
  render(<FehltMeldungScreen user={user} onBack={() => {}} />)
  expect(await screen.findByText('Chefin: Ist erfasst')).toBeTruthy()
  const senden = screen.getByRole('button', { name: 'Senden' }) as HTMLButtonElement
  expect(senden.disabled).toBe(true)
  const feld = screen.getByLabelText('Was fehlt?') as HTMLTextAreaElement
  fireEvent.change(feld, { target: { value: ' Motor ' } })
  fireEvent.change(await screen.findByLabelText('Projekt (freiwillig)'), { target: { value: 'p-1' } })
  fireEvent.click(senden)
  await waitFor(() => expect(melde).toHaveBeenCalledWith('Motor', 'p-1'))
  expect(await screen.findByText(/^Gesendet/)).toBeTruthy()
  expect(feld.value).toBe('')
})

it('behält den Text, wenn das Senden scheitert', async () => {
  vi.spyOn(api, 'meldeFehlendes').mockRejectedValue(new Error('Server weg'))
  render(<FehltMeldungScreen user={user} onBack={() => {}} />)
  const feld = screen.getByLabelText('Was fehlt?') as HTMLTextAreaElement
  fireEvent.change(feld, { target: { value: 'Motor' } })
  fireEvent.click(screen.getByRole('button', { name: 'Senden' }))
  expect((await screen.findByRole('alert')).textContent).toBe('Server weg')
  expect(feld.value).toBe('Motor')
})
