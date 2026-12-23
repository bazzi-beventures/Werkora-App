import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import type { UserInfo } from '../../api/auth'
import * as api from '../../api/fehltMeldungen'
import { queryClient } from '../../shared/queryClient'
import { FehltMeldungen } from './FehltMeldungen'

const konto = (role: string, module = ['fehlt_meldung']) => ({ role, enabled_modules: module }) as unknown as UserInfo
const m = (id: string, text: string) => ({
  id, created_by_name: 'Hans', text, project_id: 'p-1', projekt: '2600559 Muster', status: 'offen',
  antwort: null, abgeschlossen_by_name: null, abgeschlossen_at: null, created_at: '2026-12-23T08:00:00Z',
}) as api.FehltMeldung

let laden: ReturnType<typeof vi.spyOn>
beforeEach(() => {
  vi.restoreAllMocks()
  laden = vi.spyOn(api, 'getOffeneFehltMeldungen').mockResolvedValue([m('m-1', 'Motor fehlt')])
})

it('poppt bei Manager light auf und verschwindet nach «Erledigt»', async () => {
  const erledige = vi.spyOn(api, 'erledigeFehltMeldung').mockResolvedValue(m('m-1', ''))
  render(<FehltMeldungen user={konto('management_light')} onNav={() => {}} />)
  await screen.findByText('Motor fehlt')
  fireEvent.change(screen.getByLabelText('Antwort an Hans'), { target: { value: 'Ist erfasst' } })
  fireEvent.click(screen.getByRole('button', { name: 'Erledigt' }))
  await waitFor(() => expect(screen.queryByRole('button')).toBeNull())
  expect(erledige).toHaveBeenCalledWith('m-1', 'Ist erfasst')
})

it('«Später» lässt den Knopf mit der Zahl stehen, eine neue Meldung öffnet die Karte wieder', async () => {
  render(<FehltMeldungen user={konto('management')} onNav={() => {}} />)
  fireEvent.click(await screen.findByRole('button', { name: 'Später' }))
  expect(screen.queryByText('Motor fehlt')).toBeNull()
  expect(screen.getByRole('button', { name: 'Fehlt etwas? 1 offen' })).toBeTruthy()
  act(() => { queryClient.setQueryData(['fehlt-meldungen', 'offene'], [m('m-1', 'Motor fehlt'), m('m-2', 'Kabel fehlt')]) })
  expect(await screen.findByText('Kabel fehlt')).toBeTruthy()
})

it('springt ins Projekt', async () => {
  const onNav = vi.fn()
  render(<FehltMeldungen user={konto('management')} onNav={onNav} />)
  fireEvent.click(await screen.findByRole('button', { name: '2600559 Muster' }))
  expect(onNav).toHaveBeenCalledWith('projects', 'p-1')
})

it.each([['admin', ['fehlt_meldung']], ['project_manager', ['fehlt_meldung']], ['management', []]])(
  'lädt nichts für %s mit Modulen %j', (role, module) => {
    render(<FehltMeldungen user={konto(role, module)} onNav={() => {}} />)
    expect(laden).not.toHaveBeenCalled()
  })
