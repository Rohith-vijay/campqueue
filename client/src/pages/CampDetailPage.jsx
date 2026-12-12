import { useCallback, useEffect, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { campApi } from '../api/endpoints'
import { getErrorMessage } from '../api/client'
import { useAuth } from '../context/AuthContext'
import { formatDate } from '../utils/format'
import { Alert, StatusBadge } from '../components/ui'
import RegisterPatientForm from '../components/RegisterPatientForm'
import QueueBoard from '../components/QueueBoard'
import PatientTable from '../components/PatientTable'
import CampStats from '../components/CampStats'

const TABS = [
  ['register', 'Register'],
  ['queue', 'Queue board'],
  ['patients', 'Patients'],
  ['stats', 'Dashboard'],
]

const NEXT_STATUS = {
  upcoming: { status: 'active', label: 'Start camp' },
  active: { status: 'completed', label: 'Mark completed' },
}

export default function CampDetailPage() {
  const { id } = useParams()
  const { isAdmin } = useAuth()
  const [searchParams, setSearchParams] = useSearchParams()
  const tab = TABS.some(([key]) => key === searchParams.get('tab')) ? searchParams.get('tab') : 'register'

  const [camp, setCamp] = useState(null)
  const [error, setError] = useState('')
  // Bumped after any change so sibling views re-fetch.
  const [refreshKey, setRefreshKey] = useState(0)
  const refresh = useCallback(() => setRefreshKey((k) => k + 1), [])

  useEffect(() => {
    campApi
      .get(id)
      .then(setCamp)
      .catch((err) => setError(getErrorMessage(err)))
  }, [id])

  async function advanceStatus() {
    const next = NEXT_STATUS[camp.status]
    if (next.status === 'completed' && !window.confirm('Close this camp? New registrations will be blocked.')) return
    try {
      setCamp(await campApi.update(camp._id, { status: next.status }))
      refresh()
    } catch (err) {
      setError(getErrorMessage(err))
    }
  }

  if (error && !camp) {
    return (
      <>
        <Alert>{error}</Alert>
        <Link to="/">← Back to camps</Link>
      </>
    )
  }
  if (!camp) return <p className="muted">Loading camp…</p>

  return (
    <>
      <Link to="/" className="back-link">
        ← All camps
      </Link>
      <div className="page-header">
        <div>
          <h1>
            {camp.name} <StatusBadge status={camp.status} />
          </h1>
          <p className="muted">
            {formatDate(camp.date)} · {camp.location}
          </p>
        </div>
        {isAdmin && NEXT_STATUS[camp.status] && (
          <button className="btn btn-outline" onClick={advanceStatus}>
            {NEXT_STATUS[camp.status].label}
          </button>
        )}
      </div>
      <Alert onClose={() => setError('')}>{error}</Alert>

      <nav className="tabs" role="tablist">
        {TABS.map(([key, label]) => (
          <button
            key={key}
            role="tab"
            aria-selected={tab === key}
            className={`tab ${tab === key ? 'tab-active' : ''}`}
            onClick={() => setSearchParams({ tab: key })}
          >
            {label}
          </button>
        ))}
      </nav>

      <div role="tabpanel">
        {tab === 'register' && <RegisterPatientForm camp={camp} onRegistered={refresh} />}
        {tab === 'queue' && <QueueBoard camp={camp} refreshKey={refreshKey} />}
        {tab === 'patients' && <PatientTable camp={camp} refreshKey={refreshKey} />}
        {tab === 'stats' && <CampStats campId={camp._id} refreshKey={refreshKey} />}
      </div>
    </>
  )
}
