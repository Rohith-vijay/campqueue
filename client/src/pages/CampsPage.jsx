import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { campApi } from '../api/endpoints'
import { getErrorMessage } from '../api/client'
import { useAuth } from '../context/AuthContext'
import { formatDate } from '../utils/format'
import { Alert, EmptyState, StatusBadge } from '../components/ui'
import CampForm from '../components/CampForm'

export default function CampsPage() {
  const { isAdmin } = useAuth()
  const [camps, setCamps] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [showForm, setShowForm] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      setCamps(await campApi.list())
      setError('')
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  async function createCamp(body) {
    await campApi.create(body)
    setShowForm(false)
    await load()
  }

  return (
    <>
      <div className="page-header">
        <div>
          <h1>Medical camps</h1>
          <p className="muted">Pick a camp to register patients and run its queue.</p>
        </div>
        {isAdmin && !showForm && (
          <button className="btn btn-primary" onClick={() => setShowForm(true)}>
            + New camp
          </button>
        )}
      </div>

      {showForm && <CampForm onSubmit={createCamp} onCancel={() => setShowForm(false)} />}
      <Alert>{error}</Alert>

      {loading ? (
        <p className="muted">Loading camps…</p>
      ) : camps.length === 0 ? (
        <EmptyState title="No camps yet">
          {isAdmin ? 'Create your first camp to get started.' : 'Ask an admin to create a camp.'}
        </EmptyState>
      ) : (
        <ul className="camp-list">
          {camps.map((camp) => (
            <li key={camp._id}>
              <Link to={`/camps/${camp._id}`} className="card camp-card">
                <div className="camp-card-top">
                  <h3>{camp.name}</h3>
                  <StatusBadge status={camp.status} />
                </div>
                <p className="muted">
                  {formatDate(camp.date)} · {camp.location}
                </p>
                <div className="chips">
                  {camp.departments.map((d) => (
                    <span key={d} className="chip">
                      {d}
                    </span>
                  ))}
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}
