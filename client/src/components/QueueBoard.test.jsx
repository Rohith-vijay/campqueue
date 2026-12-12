import { act, fireEvent, render, screen } from '@testing-library/react'
import QueueBoard from './QueueBoard'
import { patientApi } from '../api/endpoints'

vi.mock('../api/endpoints', () => ({
  patientApi: { list: vi.fn(), callNext: vi.fn(), updateStatus: vi.fn() },
}))

const camp = { _id: 'c1', status: 'active', departments: ['General', 'Eye'] }

const patient = (overrides = {}) => ({
  _id: 'p1',
  name: 'Ravi',
  age: 40,
  gender: 'male',
  department: 'General',
  tokenNumber: 1,
  status: 'waiting',
  calledAt: null,
  ...overrides,
})

const waitingPage = (items) => ({
  success: true,
  data: items,
  meta: { page: 1, limit: 100, total: items.length, pages: 1 },
})

/** list() is called once per status; serve `waiting` items and empty pages otherwise. */
function mockList(waiting) {
  patientApi.list.mockImplementation((_campId, params) =>
    Promise.resolve(params.status === 'waiting' ? waitingPage(waiting) : waitingPage([])),
  )
}

describe('QueueBoard', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('fetches the queue grouped by status and renders waiting patients', async () => {
    mockList([
      patient(),
      patient({ _id: 'p2', name: 'Lakshmi', age: 62, gender: 'female', tokenNumber: 2, department: 'Eye' }),
    ])
    render(<QueueBoard camp={camp} refreshKey={0} />)

    expect(await screen.findByText(/Ravi, 40/)).toBeInTheDocument()
    expect(screen.getByText(/Lakshmi, 62/)).toBeInTheDocument()
    expect(screen.getAllByText('1 waiting')).toHaveLength(2)
  })

  it('auto-refreshes every 10 seconds', async () => {
    mockList([patient()])

    // Fake timers only here, advanced by hand — no findBy/userEvent polling.
    vi.useFakeTimers()
    try {
      render(<QueueBoard camp={camp} refreshKey={0} />)
      await act(async () => {})
      const callsAfterLoad = patientApi.list.mock.calls.length
      expect(callsAfterLoad).toBeGreaterThan(0)

      await act(async () => {
        vi.advanceTimersByTime(10000)
      })
      expect(patientApi.list.mock.calls.length).toBeGreaterThan(callsAfterLoad)

      await act(async () => {
        vi.advanceTimersByTime(10000)
      })
      expect(patientApi.list.mock.calls.length).toBeGreaterThan(callsAfterLoad + 2)
    } finally {
      vi.useRealTimers()
    }
  })

  it('refetches immediately when refreshKey changes', async () => {
    mockList([patient()])
    const { rerender } = render(<QueueBoard camp={camp} refreshKey={0} />)
    await act(async () => {})
    patientApi.list.mockClear()

    rerender(<QueueBoard camp={camp} refreshKey={1} />)
    await act(async () => {})
    expect(patientApi.list).toHaveBeenCalled()
  })

  it('stops polling after unmount', async () => {
    mockList([patient()])

    vi.useFakeTimers()
    try {
      const { unmount } = render(<QueueBoard camp={camp} refreshKey={0} />)
      await act(async () => {})
      unmount()
      patientApi.list.mockClear()

      await act(async () => {
        vi.advanceTimersByTime(30000)
      })
      expect(patientApi.list).not.toHaveBeenCalled()
    } finally {
      vi.useRealTimers()
    }
  })

  it('calls the next patient, shows the notice, and refetches', async () => {
    mockList([patient()])
    patientApi.callNext.mockResolvedValue(patient({ status: 'in_consultation' }))
    render(<QueueBoard camp={camp} refreshKey={0} />)
    await screen.findByText(/Ravi, 40/)
    patientApi.list.mockClear()

    fireEvent.click(screen.getAllByRole('button', { name: 'Call next' })[0])

    expect(await screen.findByText(/Now calling G-1 · Ravi/)).toBeInTheDocument()
    expect(patientApi.callNext).toHaveBeenCalledWith('c1', 'General')
    expect(patientApi.list).toHaveBeenCalled() // refetch after the action
  })

  it('moves a serving patient to completed', async () => {
    patientApi.list.mockImplementation((_campId, params) =>
      Promise.resolve(
        params.status === 'in_consultation'
          ? waitingPage([patient({ status: 'in_consultation', calledAt: '2026-12-20T09:05:00.000Z' })])
          : waitingPage([]),
      ),
    )
    patientApi.updateStatus.mockResolvedValue(patient({ status: 'completed' }))
    render(<QueueBoard camp={camp} refreshKey={0} />)
    await screen.findByRole('button', { name: 'Done' })

    fireEvent.click(screen.getByRole('button', { name: 'Done' }))

    await act(async () => {})
    expect(patientApi.updateStatus).toHaveBeenCalledWith('p1', 'completed')
  })

  it('shows a friendly error when the queue fails to load', async () => {
    patientApi.list.mockRejectedValue({
      response: { data: { error: { message: 'Cannot reach the server. Check your connection.' } } },
    })
    render(<QueueBoard camp={camp} refreshKey={0} />)

    expect(await screen.findByRole('alert')).toHaveTextContent('Cannot reach the server')
  })
})
