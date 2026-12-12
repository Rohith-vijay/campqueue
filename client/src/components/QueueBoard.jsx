import { useEffect, useState } from 'react'
import { patientApi } from '../api/endpoints'
import { getErrorMessage } from '../api/client'
import { formatTime, tokenLabel } from '../utils/format'
import { Alert } from './ui'
import useAsync from '../hooks/useAsync'

const REFRESH_MS = 10000

/** Groups the live queue by department, one column per desk. */
export default function QueueBoard({ camp, refreshKey }) {
  const [actionError, setActionError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(null)

  const { data: patients, error: listError, refetch } = useAsync(
    async () => {
      const statuses = ['waiting', 'in_consultation', 'skipped']
      const results = await Promise.all(
        statuses.map((status) => patientApi.list(camp._id, { status, limit: 100 })),
      )
      return results.flatMap((r) => r.data)
    },
    [camp._id, refreshKey],
    [],
  )

  const error = actionError || (listError ? getErrorMessage(listError) : '')

  // Poll every 10s so several volunteers' screens stay roughly in sync.
  // The initial load and loads on camp/refreshKey change are handled by
  // the hook's deps above.
  useEffect(() => {
    const id = setInterval(() => {
      refetch().catch(() => {
        /* the hook already recorded the failure in its own error state */
      })
    }, REFRESH_MS)
    return () => clearInterval(id)
  }, [refetch])

  async function run(key, action, successMessage) {
    setBusy(key)
    setActionError('')
    try {
      const result = await action()
      if (successMessage) setNotice(successMessage(result))
      await refetch()
    } catch (err) {
      setActionError(getErrorMessage(err))
      // Our view may be stale (e.g. someone else already moved this patient), so reload.
      // A failed reload is already recorded in the hook's error state; don't rethrow it.
      await refetch().catch(() => {})
    } finally {
      setBusy(null)
    }
  }

  const callNext = (department) =>
    run(`next-${department}`, () => patientApi.callNext(camp._id, department), (p) =>
      `Now calling ${tokenLabel(p.department, p.tokenNumber)} · ${p.name}`,
    )

  const move = (patient, status) =>
    run(patient._id, () => patientApi.updateStatus(patient._id, status))

  const isActive = camp.status === 'active'

  return (
    <>
      {!isActive && (
        <Alert type="info">
          {camp.status === 'upcoming'
            ? 'This camp has not started. An admin must start it before patients can be called.'
            : 'This camp is completed.'}
        </Alert>
      )}
      <Alert onClose={() => setActionError('')}>{error}</Alert>
      <Alert type="success" onClose={() => setNotice('')}>
        {notice}
      </Alert>

      <div className="queue-grid">
        {camp.departments.map((department) => {
          const inDept = patients.filter((p) => p.department === department)
          const serving = inDept.filter((p) => p.status === 'in_consultation')
          const waiting = inDept.filter((p) => p.status === 'waiting')
          const skipped = inDept.filter((p) => p.status === 'skipped')

          return (
            <section key={department} className="card queue-col" aria-label={`${department} queue`}>
              <header className="queue-col-head">
                <h3>{department}</h3>
                <span className="muted">{waiting.length} waiting</span>
              </header>

              <button
                className="btn btn-primary btn-block"
                disabled={!isActive || waiting.length === 0 || busy === `next-${department}`}
                onClick={() => callNext(department)}
              >
                Call next
              </button>

              <h4>Now serving</h4>
              {serving.length === 0 && <p className="muted small">Nobody in consultation</p>}
              {serving.map((p) => (
                <div key={p._id} className="queue-item serving">
                  <div>
                    <strong className="token">{tokenLabel(p.department, p.tokenNumber)}</strong> {p.name}
                    <div className="muted small">called {formatTime(p.calledAt)}</div>
                  </div>
                  <div className="queue-actions">
                    <button className="btn btn-sm btn-success" disabled={busy === p._id} onClick={() => move(p, 'completed')}>
                      Done
                    </button>
                    <button className="btn btn-sm btn-ghost" disabled={busy === p._id} onClick={() => move(p, 'skipped')}>
                      No-show
                    </button>
                  </div>
                </div>
              ))}

              <h4>Waiting</h4>
              {waiting.length === 0 && <p className="muted small">Queue is empty</p>}
              <ol className="waiting-list">
                {waiting.map((p) => (
                  <li key={p._id} className="queue-item">
                    <span>
                      <strong className="token">{tokenLabel(p.department, p.tokenNumber)}</strong> {p.name}, {p.age}
                    </span>
                    <button className="btn btn-sm btn-ghost" disabled={busy === p._id} onClick={() => move(p, 'skipped')}>
                      Skip
                    </button>
                  </li>
                ))}
              </ol>

              {skipped.length > 0 && (
                <>
                  <h4>Skipped / no-show</h4>
                  {skipped.map((p) => (
                    <div key={p._id} className="queue-item muted">
                      <span>
                        <span className="token">{tokenLabel(p.department, p.tokenNumber)}</span> {p.name}
                      </span>
                      <button className="btn btn-sm btn-ghost" disabled={busy === p._id} onClick={() => move(p, 'waiting')}>
                        Re-queue
                      </button>
                    </div>
                  ))}
                </>
              )}
            </section>
          )
        })}
      </div>
    </>
  )
}
