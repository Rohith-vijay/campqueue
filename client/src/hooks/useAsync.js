import { useCallback, useEffect, useRef, useState } from 'react'

function depsEqual(a, b) {
  return a.length === b.length && a.every((value, i) => Object.is(value, b[i]))
}

/**
 * Runs an async function whenever `deps` change and exposes
 * { data, loading, error, refetch }.
 *
 * - Responses for superseded deps (or unmounted components) are ignored,
 *   so the UI never flashes a stale result or updates after unmount.
 * - `refetch` re-runs the function with the current deps. It rejects when
 *   the fetch fails (the error is also recorded in state), so callers
 *   that fire-and-forget should add `.catch(() => {})`.
 * - `error` is the raw thrown error; callers map it with getErrorMessage.
 * - `initialData` seeds `data` before the first response lands.
 *
 * The fetcher is kept in a ref so callers can pass an inline function
 * without making every render look like a deps change; only `deps`
 * drive refetches.
 */
export default function useAsync(fetcher, deps = [], initialData = undefined) {
  const [data, setData] = useState(initialData)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  // Latest fetcher, updated in an effect so writing the ref during
  // render never happens.
  const fetcherRef = useRef(fetcher)
  useEffect(() => {
    fetcherRef.current = fetcher
  })

  // When deps change, show loading again. Adjusting state during render
  // is React's endorsed way to react to changed inputs — it keeps the
  // synchronous setState out of the fetch effect below.
  const [activeDeps, setActiveDeps] = useState(deps)
  if (!depsEqual(activeDeps, deps)) {
    setActiveDeps(deps)
    if (!loading) setLoading(true)
  }

  // Bumped on every run and on unmount; only the current version may
  // set state. This is what makes stale responses harmless.
  const versionRef = useRef(0)
  useEffect(
    () => () => {
      versionRef.current += 1
    },
    [],
  )

  // Manual re-run (refetch). Called from events/intervals, so setting
  // loading synchronously here is fine.
  const refetch = useCallback(async () => {
    const version = ++versionRef.current
    setLoading(true)
    setError(null)
    try {
      const result = await fetcherRef.current()
      if (versionRef.current === version) {
        setData(result)
        setError(null)
      }
      return result
    } catch (err) {
      if (versionRef.current === version) setError(err)
      throw err
    } finally {
      if (versionRef.current === version) setLoading(false)
    }
  }, [])

  // Load on mount and whenever the caller says the inputs changed.
  // Only async completions set state here — loading was already flipped
  // during render — so nothing setStates synchronously in this effect.
  useEffect(() => {
    const version = ++versionRef.current
    let cancelled = false
    ;(async () => {
      try {
        const result = await fetcherRef.current()
        if (!cancelled && versionRef.current === version) {
          setData(result)
          setError(null)
          setLoading(false)
        }
      } catch (err) {
        if (!cancelled && versionRef.current === version) {
          setError(err)
          setLoading(false)
        }
      }
    })()
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)

  return { data, loading, error, refetch }
}
