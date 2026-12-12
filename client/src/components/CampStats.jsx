import { useEffect, useState } from 'react'
import { campApi } from '../api/endpoints'
import { getErrorMessage } from '../api/client'
import { Alert } from './ui'

const TILES = [
  ['all', 'Registered'],
  ['waiting', 'Waiting'],
  ['in_consultation', 'In consultation'],
  ['completed', 'Completed'],
  ['skipped', 'Skipped'],
]

export default function CampStats({ campId, refreshKey }) {
  const [stats, setStats] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    campApi
      .stats(campId)
      .then((s) => (setStats(s), setError('')))
      .catch((err) => setError(getErrorMessage(err)))
  }, [campId, refreshKey])

  if (error) return <Alert>{error}</Alert>
  if (!stats) return <p className="muted">Loading stats…</p>

  const max = Math.max(1, ...stats.departments.map((d) => d.waiting + d.in_consultation + d.completed + d.skipped))

  return (
    <>
      <div className="stat-tiles">
        {TILES.map(([key, label]) => (
          <div key={key} className={`card stat-tile stat-${key}`}>
            <span className="stat-value">{stats.totals[key]}</span>
            <span className="muted">{label}</span>
          </div>
        ))}
      </div>

      <div className="card">
        <h3>By department</h3>
        <div className="legend">
          <span className="dot dot-completed" /> Completed <span className="dot dot-in_consultation" /> In consultation{' '}
          <span className="dot dot-waiting" /> Waiting <span className="dot dot-skipped" /> Skipped
        </div>
        {stats.departments.map((d) => {
          const total = d.waiting + d.in_consultation + d.completed + d.skipped
          return (
            <div key={d.department} className="dept-row">
              <span className="dept-name">{d.department}</span>
              <div className="bar" style={{ width: `${(total / max) * 100}%` }} title={`${total} patients`}>
                {['completed', 'in_consultation', 'waiting', 'skipped'].map((s) =>
                  d[s] ? <span key={s} className={`seg seg-${s}`} style={{ flex: d[s] }} /> : null,
                )}
              </div>
              <span className="dept-total">{total}</span>
            </div>
          )
        })}
      </div>
    </>
  )
}
