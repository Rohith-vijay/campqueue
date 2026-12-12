import { useState } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { getErrorMessage, getFieldErrors } from '../api/client'
import { validateAuth } from '../utils/validation'
import { Alert, Field } from '../components/ui'

const EMPTY = { name: '', email: '', password: '' }

export default function LoginPage() {
  const { user, login, register } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [mode, setMode] = useState('login')
  const [values, setValues] = useState(EMPTY)
  const [errors, setErrors] = useState({})
  const [serverError, setServerError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  if (user) return <Navigate to="/" replace />

  const onChange = (e) => setValues((v) => ({ ...v, [e.target.name]: e.target.value }))

  async function onSubmit(e) {
    e.preventDefault()
    setServerError('')
    const found = validateAuth(values, mode)
    setErrors(found)
    if (Object.keys(found).length) return

    setSubmitting(true)
    try {
      const body = mode === 'login' ? { email: values.email, password: values.password } : values
      await (mode === 'login' ? login(body) : register(body))
      navigate(location.state?.from?.pathname || '/', { replace: true })
    } catch (err) {
      setErrors(getFieldErrors(err))
      setServerError(getErrorMessage(err))
    } finally {
      setSubmitting(false)
    }
  }

  const switchMode = () => {
    setMode((m) => (m === 'login' ? 'register' : 'login'))
    setErrors({})
    setServerError('')
  }

  return (
    <div className="auth-page">
      <div className="auth-card card">
        <h1 className="brand brand-lg">
          <span className="brand-mark" aria-hidden="true">+</span> CampQueue
        </h1>
        <p className="muted">Patient registration and token queue for free medical camps.</p>

        <h2>{mode === 'login' ? 'Log in' : 'Create an account'}</h2>
        <Alert onClose={() => setServerError('')}>{serverError}</Alert>

        <form onSubmit={onSubmit} noValidate>
          {mode === 'register' && (
            <Field label="Full name" name="name" error={errors.name}>
              {(p) => <input {...p} value={values.name} onChange={onChange} autoComplete="name" />}
            </Field>
          )}
          <Field label="Email" name="email" error={errors.email}>
            {(p) => <input {...p} type="email" value={values.email} onChange={onChange} autoComplete="email" />}
          </Field>
          <Field label="Password" name="password" error={errors.password}>
            {(p) => (
              <input
                {...p}
                type="password"
                value={values.password}
                onChange={onChange}
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              />
            )}
          </Field>
          <button className="btn btn-primary btn-block" disabled={submitting}>
            {submitting ? 'Please wait…' : mode === 'login' ? 'Log in' : 'Create account'}
          </button>
        </form>

        <p className="auth-switch">
          {mode === 'login' ? 'New volunteer?' : 'Already have an account?'}{' '}
          <button type="button" className="link-btn" onClick={switchMode}>
            {mode === 'login' ? 'Create an account' : 'Log in'}
          </button>
        </p>
      </div>
    </div>
  )
}
