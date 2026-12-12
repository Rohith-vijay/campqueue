import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import CampsPage from './CampsPage'
import { campApi } from '../api/endpoints'

vi.mock('../api/endpoints', () => ({
  campApi: { list: vi.fn(), create: vi.fn() },
}))

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({ isAdmin: true }),
}))

const camps = [
  { _id: 'c1', name: 'River Camp', date: '2026-12-20', location: 'Hall A', status: 'active', departments: ['General', 'Eye'] },
  { _id: 'c2', name: 'Hill Camp', date: '2026-12-21', location: 'School', status: 'upcoming', departments: ['General'] },
]

function renderPage() {
  return render(
    <MemoryRouter>
      <CampsPage />
    </MemoryRouter>,
  )
}

describe('CampsPage', () => {
  beforeEach(() => vi.clearAllMocks())

  it('shows the camps returned by the API', async () => {
    campApi.list.mockResolvedValue(camps)
    renderPage()

    expect(await screen.findByText('River Camp')).toBeInTheDocument()
    expect(screen.getByText('Hill Camp')).toBeInTheDocument()
    expect(campApi.list).toHaveBeenCalledTimes(1)
  })

  it('shows the empty state when there are no camps', async () => {
    campApi.list.mockResolvedValue([])
    renderPage()

    expect(await screen.findByText('No camps yet')).toBeInTheDocument()
  })

  it('shows a friendly error when listing fails', async () => {
    campApi.list.mockRejectedValue({
      response: { data: { error: { message: 'Cannot reach the server. Check your connection.' } } },
    })
    renderPage()

    expect(await screen.findByRole('alert')).toHaveTextContent('Cannot reach the server')
  })
})
