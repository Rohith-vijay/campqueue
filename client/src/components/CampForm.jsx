import { useState } from 'react'
import { getErrorMessage, getFieldErrors } from '../api/client'
import { parseDepartments, validateCamp } from '../utils/validation'
import { Alert, Field } from './ui'

const today = () => new Date().toISOString().slice(0, 10)
const EMPTY = { name: '', location: '', date: today(), departments: 'General Medicine, Eye, Dental' }

export default function CampForm({ onSubmit, onCancel }) {
  const [values, setValues] = useState(EMPTY)
  const [errors, setErrors] = useState({})
  const [serverError, setServerError] = useState('')
  const [saving, setSaving] = useState(false)

  const onChange = (e) => setValues((v) => ({ ...v, [e.target.name]: e.target.value }))

  async function handleSubmit(e) {
    e.preventDefault()
    const found = validateCamp(values)
    setErrors(found)
    if (Object.keys(found).length) return

    setSaving(true)
    setServerError('')
    try {
      await onSubmit({ ...values, departments: parseDepartments(values.departments) })
      setValues(EMPTY)
    } catch (err) {
      setErrors(getFieldErrors(err))
      setServerError(getErrorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  return (
    <form className="card form-grid" onSubmit={handleSubmit} noValidate>
      <h3 className="span-2">New camp</h3>
      <Alert onClose={() => setServerError('')}>{serverError}</Alert>
      <Field label="Camp name" name="name" error={errors.name}>
        {(p) => <input {...p} value={values.name} onChange={onChange} placeholder="Free Health Check-up Camp" />}
      </Field>
      <Field label="Date" name="date" error={errors.date}>
        {(p) => <input {...p} type="date" value={values.date} onChange={onChange} />}
      </Field>
      <div className="span-2">
        <Field label="Location" name="location" error={errors.location}>
          {(p) => <input {...p} value={values.location} onChange={onChange} placeholder="Community Hall, Vijayawada" />}
        </Field>
      </div>
      <div className="span-2">
        <Field label="Departments" name="departments" error={errors.departments} hint="Comma-separated">
          {(p) => <input {...p} value={values.departments} onChange={onChange} />}
        </Field>
      </div>
      <div className="form-actions span-2">
        <button type="button" className="btn btn-ghost" onClick={onCancel}>
          Cancel
        </button>
        <button className="btn btn-primary" disabled={saving}>
          {saving ? 'Saving…' : 'Create camp'}
        </button>
      </div>
    </form>
  )
}
