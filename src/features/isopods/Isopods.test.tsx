import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { db } from '../../db/database'
import { AuthContext, type AuthContextValue } from '../../auth/authContext'
import { IsopodsPage } from '../../pages/IsopodsPage'

const auth: AuthContextValue = {
  backendUnavailable: false,
  configured: false,
  loading: false,
  session: null,
  user: null,
  signIn: async () => undefined,
  signUp: async () => undefined,
  signOut: async () => undefined,
  requestPasswordReset: async () => undefined,
  updatePassword: async () => undefined,
}
function mount(path = '/isopods') {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  const view = render(
    <AuthContext.Provider value={auth}>
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={[path]}>
          <Routes>
            <Route path="/isopods" element={<IsopodsPage />} />
            <Route path="/isopods/:colonyId" element={<IsopodsPage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    </AuthContext.Provider>,
  )
  return { ...view, client }
}
const waitForDialogClose = () =>
  waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())

function fill(label: string, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } })
}

describe('Isopod collection', () => {
  beforeEach(async () => {
    await db.isopodEvents.clear()
    await db.isopodColonies.clear()
  })
  afterEach(() => {
    cleanup()
    vi.restoreAllMocks()
  })
  it('creates a colony, saves and edits care history, persists across reload and archives without losing history', async () => {
    const first = mount()
    await screen.findByRole('heading', { name: 'Start your isopod collection' })
    fireEvent.click(screen.getByRole('button', { name: 'Add colony' }))
    fill('Colony name', 'Assorted Laevis')
    fill('Species (scientific name)', 'Porcellio laevis')
    fill('Morph / variety', 'Assorted')
    fill('Starting population (estimated)', '10')
    fill('Target humidity (%)', '70')
    fireEvent.click(screen.getByRole('button', { name: 'Save colony' }))
    await waitForDialogClose()
    await screen.findByRole('heading', { name: 'Assorted Laevis' })
    await waitFor(() => expect(db.isopodColonies.count()).resolves.toBe(1))
    fireEvent.click(screen.getByRole('button', { name: 'Population count' }))
    fill('Estimated population', '23')
    fill('Details / notes', 'New juveniles')
    fireEvent.click(screen.getByRole('button', { name: 'Save entry' }))
    await waitForDialogClose()
    await screen.findByText('Count: 23')
    fireEvent.click(
      screen.getByRole('button', { name: 'Edit Population count entry' }),
    )
    fill('Estimated population', '0')
    fireEvent.click(screen.getByRole('button', { name: 'Save entry' }))
    await waitForDialogClose()
    await screen.findByText('Count: 0')
    const colony = (await db.isopodColonies.toArray())[0]!
    first.unmount()
    first.client.clear()
    mount('/isopods/' + colony.id)
    await screen.findByText('Count: 0')
    fireEvent.click(screen.getByRole('button', { name: 'Edit colony' }))
    fill('Status', 'Archived')
    fireEvent.click(screen.getByRole('button', { name: 'Save colony' }))
    await waitForDialogClose()
    await screen.findByText('Archived')
    fireEvent.click(screen.getByRole('link', { name: 'All colonies' }))
    await screen.findByRole('heading', { name: 'No matching colonies' })
    fill('Colony status', 'Archived')
    const archived = await screen.findByRole('link', {
      name: /Assorted Laevis/,
    })
    expect(within(archived).getByText('Archived')).toBeTruthy()
    fireEvent.click(archived)
    await screen.findByText('Count: 0')
    expect(await db.isopodEvents.count()).toBe(1)
    fireEvent.click(
      screen.getByRole('button', { name: 'Delete Population count entry' }),
    )
    await screen.findByText(/No care entries yet/)
    expect(await db.isopodEvents.count()).toBe(0)
  })
})
