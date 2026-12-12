import { useCallback, useEffect, useState } from 'react'
import { patientApi } from '../api/endpoints'
import { getErrorMessage } from '../api/client'
import { formatTime, tokenLabel } from '../utils/format'
import { Alert } from './ui'

const REFRESH_MS = 10000

/** Groups the live queue by department, one column per desk. */
export default function QueueBoard({ camp, refreshKey }) {
  const [patients, setPatients] = useState([])
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(null)

  const load = useCallback(async () => {
    try {
      const statuses = ['waiting', 'in_consultation', 'skipped']
      const results = await Promise.all(
        statuses.map((status) => patientApi.list(camp._id, { status, limit: 100 })),
      )
      setPatients(results.flatMap((r) => r.data))
      setError('')
    } catch (err) {
      setError(getErrorMessage(err))
    }
  }, [camp._id])

  // Poll so several volunteers' screens stay roughly in sync.
  useEffect(() => {
    load()
    const id = setInterval(load, REFRESH_MS)
    return () => clearInterval(id)
  }, [load, refreshKey])

  async function run(key, action, successMessage) {
    setBusy(key)
    setError('')
    try {
      const result = await action()
      if (successMessage) setNotice(successMessage(result))
      await load()
    } catch (err) {
      setError(getErrorMessage(err))
      await load() // our view may be stale, e.g. someone else already moved this patient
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
      <Alert onClose={() => setError('')}>{error}</Alert>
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
