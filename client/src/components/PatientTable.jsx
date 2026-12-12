import { useEffect, useState } from 'react'
import { patientApi } from '../api/endpoints'
import { getErrorMessage } from '../api/client'
import { STATUS_LABELS, formatTime, tokenLabel } from '../utils/format'
import { Alert, EmptyState, StatusBadge } from './ui'

const PAGE_SIZE = 10

export default function PatientTable({ camp, refreshKey }) {
  const [filters, setFilters] = useState({ q: '', status: '', department: '' })
  const [debouncedQ, setDebouncedQ] = useState('')
  const [page, setPage] = useState(1)
  const [result, setResult] = useState({ data: [], meta: { total: 0, pages: 1 } })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  // Wait for the user to stop typing before searching.
  useEffect(() => {
    const id = setTimeout(() => setDebouncedQ(filters.q.trim()), 300)
    return () => clearTimeout(id)
  }, [filters.q])

  useEffect(() => {
    let cancelled = false // ignore responses that arrive after a newer request
    setLoading(true)
    const params = { page, limit: PAGE_SIZE }
    if (debouncedQ) params.q = debouncedQ
    if (filters.status) params.status = filters.status
    if (filters.department) params.department = filters.department

    patientApi
      .list(camp._id, params)
      .then((res) => !cancelled && (setResult(res), setError('')))
      .catch((err) => !cancelled && setError(getErrorMessage(err)))
      .finally(() => !cancelled && setLoading(false))
    return () => {
      cancelled = true
    }
  }, [camp._id, page, debouncedQ, filters.status, filters.department, refreshKey])

  const onFilter = (e) => {
    setFilters((f) => ({ ...f, [e.target.name]: e.target.value }))
    setPage(1)
  }

  const { data: patients, meta } = result

  return (
    <div className="card">
      <div className="filters">
        <input
          name="q"
          type="search"
          placeholder="Search name, phone or token no."
          aria-label="Search patients"
          value={filters.q}
          onChange={onFilter}
        />
        <select name="status" aria-label="Filter by status" value={filters.status} onChange={onFilter}>
          <option value="">All statuses</option>
          {['waiting', 'in_consultation', 'completed', 'skipped'].map((s) => (
            <option key={s} value={s}>
              {STATUS_LABELS[s]}
            </option>
          ))}
        </select>
        <select name="department" aria-label="Filter by department" value={filters.department} onChange={onFilter}>
          <option value="">All departments</option>
          {camp.departments.map((d) => (
            <option key={d}>{d}</option>
          ))}
        </select>
      </div>

      <Alert>{error}</Alert>

      {!loading && patients.length === 0 ? (
        <EmptyState title="No patients match">Try clearing the filters.</EmptyState>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Token</th>
                <th>Name</th>
                <th>Age / Sex</th>
                <th>Phone</th>
                <th>Department</th>
                <th>Status</th>
                <th>Registered</th>
              </tr>
            </thead>
            <tbody aria-busy={loading}>
              {patients.map((p) => (
                <tr key={p._id}>
                  <td className="token">{tokenLabel(p.department, p.tokenNumber)}</td>
                  <td>
                    {p.name}
                    {p.symptoms && <div className="muted small">{p.symptoms}</div>}
                  </td>
                  <td>
                    {p.age} / {p.gender[0].toUpperCase()}
                  </td>
                  <td>{p.phone || '—'}</td>
                  <td>{p.department}</td>
                  <td>
                    <StatusBadge status={p.status} />
                  </td>
                  <td>{formatTime(p.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="pagination">
        <span className="muted">
          {meta.total} patient{meta.total === 1 ? '' : 's'}
        </span>
        <div>
          <button className="btn btn-sm btn-ghost" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
            ← Prev
          </button>
          <span className="page-num">
            Page {page} of {meta.pages}
          </span>
          <button
            className="btn btn-sm btn-ghost"
            disabled={page >= meta.pages}
            onClick={() => setPage((p) => p + 1)}
          >
            Next →
          </button>
        </div>
      </div>
    </div>
  )
}
