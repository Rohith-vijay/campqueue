import { act, fireEvent, render, screen } from '@testing-library/react'
import PatientTable from './PatientTable'
import { patientApi } from '../api/endpoints'

vi.mock('../api/endpoints', () => ({
  patientApi: { list: vi.fn() },
}))

const camp = { _id: 'c1', departments: ['General', 'Eye'] }

const patient = (overrides = {}) => ({
  _id: 'p1',
  name: 'Ravi',
  age: 40,
  gender: 'male',
  phone: '9876543210',
  department: 'General',
  symptoms: '',
  tokenNumber: 3,
  status: 'waiting',
  createdAt: '2026-12-20T09:00:00.000Z',
  ...overrides,
})

const page = (items, meta = {}) => ({
  success: true,
  data: items,
  meta: { page: 1, limit: 10, total: items.length, pages: 1, ...meta },
})

/** Render and wait for the initial fetch + render to settle. */
async function renderSettled() {
  const utils = render(<PatientTable camp={camp} refreshKey={0} />)
  await act(async () => {})
  return utils
}

describe('PatientTable', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('loads the first page for the camp', async () => {
    patientApi.list.mockResolvedValue(page([patient()]))
    await renderSettled()

    expect(patientApi.list).toHaveBeenCalledWith('c1', { page: 1, limit: 10 })
    expect(screen.getByText('Ravi')).toBeInTheDocument()
    expect(screen.getByText('1 patient')).toBeInTheDocument()
  })

  it('debounces search input by 300ms before fetching', async () => {
    patientApi.list.mockResolvedValue(page([]))

    // Fake timers only for this test: userEvent + findBy would otherwise
    // poll on the frozen clock and hang.
    vi.useFakeTimers()
    try {
      render(<PatientTable camp={camp} refreshKey={0} />)
      await act(async () => {})
      patientApi.list.mockClear()

      fireEvent.change(screen.getByLabelText('Search patients'), { target: { value: 'rav' } })
      fireEvent.change(screen.getByLabelText('Search patients'), { target: { value: 'ravi' } })

      expect(patientApi.list).not.toHaveBeenCalled()

      await act(async () => {
        vi.advanceTimersByTime(300)
      })
      expect(patientApi.list).toHaveBeenCalledWith('c1', { page: 1, limit: 10, q: 'ravi' })
    } finally {
      vi.useRealTimers()
    }
  })

  it('refetches with the next page when Next is clicked', async () => {
    patientApi.list.mockResolvedValue(
      page([patient()], { page: 1, limit: 10, total: 25, pages: 3 }),
    )
    await renderSettled()
    patientApi.list.mockClear()

    fireEvent.click(screen.getByRole('button', { name: /next/i }))
    await act(async () => {})

    expect(patientApi.list).toHaveBeenCalledWith('c1', { page: 2, limit: 10 })
  })

  it('resets to page 1 when a filter changes', async () => {
    patientApi.list.mockResolvedValue(
      page([patient()], { page: 2, limit: 10, total: 25, pages: 3 }),
    )
    await renderSettled()
    patientApi.list.mockClear()

    fireEvent.change(screen.getByLabelText('Filter by status'), { target: { value: 'waiting' } })
    await act(async () => {})

    expect(patientApi.list).toHaveBeenCalledWith('c1', { page: 1, limit: 10, status: 'waiting' })
  })

  it('refetches when refreshKey changes', async () => {
    patientApi.list.mockResolvedValue(page([patient()]))
    const { rerender } = await renderSettled()
    patientApi.list.mockClear()

    rerender(<PatientTable camp={camp} refreshKey={1} />)
    await act(async () => {})
    expect(patientApi.list).toHaveBeenCalledWith('c1', { page: 1, limit: 10 })
  })

  it('shows the friendly error when the list request fails', async () => {
    patientApi.list.mockRejectedValue({
      response: { data: { error: { message: 'Cannot reach the server. Check your connection.' } } },
    })
    await renderSettled()

    expect(await screen.findByRole('alert')).toHaveTextContent('Cannot reach the server')
  })
})
