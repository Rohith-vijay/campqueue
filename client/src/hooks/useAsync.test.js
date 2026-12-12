import { act, renderHook, waitFor } from '@testing-library/react'
import useAsync from './useAsync'

/** A promise the test resolves/rejects by hand, in whatever order it likes. */
function deferred() {
  let resolve
  let reject
  const promise = new Promise((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

describe('useAsync', () => {
  it('starts loading with the initial data, then resolves', async () => {
    const { result } = renderHook(() =>
      useAsync(async () => 'hello', [], 'initial'),
    )

    expect(result.current.loading).toBe(true)
    expect(result.current.data).toBe('initial')
    expect(result.current.error).toBeNull()

    await waitFor(() => expect(result.current.loading).toBe(false))
    expect(result.current.data).toBe('hello')
    expect(result.current.error).toBeNull()
  })

  it('records the error instead of data when the fetch fails', async () => {
    const boom = new Error('boom')
    const { result } = renderHook(() =>
      useAsync(async () => {
        throw boom
      }, [], 'initial'),
    )

    await waitFor(() => expect(result.current.loading).toBe(false))
    expect(result.current.error).toBe(boom)
    expect(result.current.data).toBe('initial') // previous data is kept
  })

  it('refetches when deps change and ignores the superseded response', async () => {
    const first = deferred()
    const second = deferred()
    const fetcher = vi.fn((dep) => (dep === 'first' ? first.promise : second.promise))

    const { result, rerender } = renderHook(
      ({ dep }) => useAsync(() => fetcher(dep), [dep]),
      { initialProps: { dep: 'first' } },
    )
    expect(fetcher).toHaveBeenCalledTimes(1)

    rerender({ dep: 'second' })
    expect(fetcher).toHaveBeenCalledTimes(2)
    expect(result.current.loading).toBe(true)

    // The second (current) response lands first…
    await act(async () => {
      second.resolve('second-result')
    })
    await waitFor(() => expect(result.current.data).toBe('second-result'))
    expect(result.current.loading).toBe(false)

    // …then the stale first response arrives late and must be ignored.
    await act(async () => {
      first.resolve('first-result')
    })
    expect(result.current.data).toBe('second-result')
  })

  it('ignores a late rejection from a superseded request', async () => {
    const first = deferred()
    const second = deferred()
    const fetcher = vi.fn((dep) => (dep === 'first' ? first.promise : second.promise))

    const { result, rerender } = renderHook(
      ({ dep }) => useAsync(() => fetcher(dep), [dep]),
      { initialProps: { dep: 'first' } },
    )

    rerender({ dep: 'second' })
    await act(async () => {
      second.resolve('ok')
    })
    await waitFor(() => expect(result.current.data).toBe('ok'))

    await act(async () => {
      first.reject(new Error('stale failure'))
    })
    expect(result.current.data).toBe('ok')
    expect(result.current.error).toBeNull()
  })

  it('refetch re-runs the fetcher and rejects on failure', async () => {
    const fetcher = vi.fn().mockResolvedValueOnce('one').mockRejectedValueOnce(new Error('nope'))
    const { result } = renderHook(() => useAsync(fetcher))

    await waitFor(() => expect(result.current.data).toBe('one'))

    // Catch inside act: passing the rejecting promise itself to act()
    // skips flushing the error state update queued before the throw.
    let caught = null
    await act(async () => {
      try {
        await result.current.refetch()
      } catch (err) {
        caught = err
      }
    })
    expect(caught?.message).toBe('nope')
    await waitFor(() => expect(result.current.error?.message).toBe('nope'))
    expect(result.current.loading).toBe(false)
    expect(fetcher).toHaveBeenCalledTimes(2)
  })

  it('does not set state after unmount', async () => {
    const d = deferred()
    const { result, unmount } = renderHook(() => useAsync(() => d.promise))

    unmount()
    await act(async () => {
      d.resolve('too late')
    })
    expect(result.current.data).toBeUndefined()
  })
})
