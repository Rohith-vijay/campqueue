import { useState } from 'react'
import { patientApi } from '../api/endpoints'
import { getErrorMessage, getFieldErrors } from '../api/client'
import { GENDERS, validatePatient } from '../utils/validation'
import { tokenLabel } from '../utils/format'
import { Alert, Field } from './ui'

const emptyValues = (department = '') => ({
  name: '',
  age: '',
  gender: '',
  phone: '',
  department,
  symptoms: '',
})

export default function RegisterPatientForm({ camp, onRegistered }) {
  const [values, setValues] = useState(() => emptyValues(camp.departments[0]))
  const [errors, setErrors] = useState({})
  const [serverError, setServerError] = useState('')
  const [lastToken, setLastToken] = useState(null)
  const [saving, setSaving] = useState(false)

  const closed = camp.status === 'completed'
  const onChange = (e) => setValues((v) => ({ ...v, [e.target.name]: e.target.value }))

  async function handleSubmit(e) {
    e.preventDefault()
    setServerError('')
    const found = validatePatient(values, camp.departments)
    setErrors(found)
    if (Object.keys(found).length) return

    setSaving(true)
    try {
      const patient = await patientApi.register(camp._id, { ...values, age: Number(values.age) })
      setLastToken(patient)
      // Keep the department selected: volunteers often register a run of patients for one desk.
      setValues(emptyValues(values.department))
      onRegistered?.(patient)
    } catch (err) {
      setErrors(getFieldErrors(err))
      setServerError(getErrorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  if (closed) {
    return <Alert type="info">This camp is completed. Registrations are closed.</Alert>
  }

  return (
    <div className="register-layout">
      <form className="card form-grid" onSubmit={handleSubmit} noValidate aria-label="Register patient">
        <Alert onClose={() => setServerError('')}>{serverError}</Alert>
        <div className="span-2">
          <Field label="Patient name" name="name" error={errors.name}>
            {(p) => <input {...p} value={values.name} onChange={onChange} autoFocus />}
          </Field>
        </div>
        <Field label="Age" name="age" error={errors.age}>
          {(p) => <input {...p} type="number" min="0" max="120" value={values.age} onChange={onChange} />}
        </Field>
        <Field label="Gender" name="gender" error={errors.gender}>
          {(p) => (
            <select {...p} value={values.gender} onChange={onChange}>
              <option value="">Select…</option>
              {GENDERS.map((g) => (
                <option key={g} value={g}>
                  {g[0].toUpperCase() + g.slice(1)}
                </option>
              ))}
            </select>
          )}
        </Field>
        <Field label="Mobile (optional)" name="phone" error={errors.phone}>
          {(p) => <input {...p} type="tel" inputMode="numeric" maxLength={10} value={values.phone} onChange={onChange} />}
        </Field>
        <Field label="Department" name="department" error={errors.department}>
          {(p) => (
            <select {...p} value={values.department} onChange={onChange}>
              {camp.departments.map((d) => (
                <option key={d}>{d}</option>
              ))}
            </select>
          )}
        </Field>
        <div className="span-2">
          <Field label="Symptoms / reason for visit" name="symptoms" error={errors.symptoms}>
            {(p) => <textarea {...p} rows={2} value={values.symptoms} onChange={onChange} />}
          </Field>
        </div>
        <div className="form-actions span-2">
          <button className="btn btn-primary" disabled={saving}>
            {saving ? 'Registering…' : 'Register & issue token'}
          </button>
        </div>
      </form>

      <aside className="card token-card" aria-live="polite">
        {lastToken ? (
          <>
            <p className="muted">Token issued</p>
            <p className="token-number">{tokenLabel(lastToken.department, lastToken.tokenNumber)}</p>
            <p>
              <strong>{lastToken.name}</strong>
            </p>
            <p className="muted">{lastToken.department}</p>
          </>
        ) : (
          <p className="muted">The token for the next registered patient will appear here.</p>
        )}
      </aside>
    </div>
  )
}
