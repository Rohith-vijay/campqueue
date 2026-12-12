// Client-side checks mirror the server rules so volunteers get instant feedback.
// The server still validates everything; these are for UX, not security.

export const GENDERS = ['female', 'male', 'other']

export function validatePatient(values, departments = []) {
  const errors = {}
  if (!values.name?.trim()) errors.name = 'Name is required'
  else if (values.name.trim().length > 80) errors.name = 'Name is too long'

  const age = Number(values.age)
  if (values.age === '' || values.age === undefined) errors.age = 'Age is required'
  else if (!Number.isInteger(age) || age < 0 || age > 120) errors.age = 'Age must be 0–120'

  if (!GENDERS.includes(values.gender)) errors.gender = 'Select a gender'

  if (values.phone && !/^[6-9]\d{9}$/.test(values.phone.trim())) {
    errors.phone = 'Enter a valid 10-digit mobile number'
  }

  if (!values.department) errors.department = 'Select a department'
  else if (departments.length && !departments.includes(values.department)) {
    errors.department = 'Unknown department'
  }

  if (values.symptoms && values.symptoms.length > 500) errors.symptoms = 'Keep it under 500 characters'
  return errors
}

export function parseDepartments(text) {
  return [...new Set(text.split(',').map((d) => d.trim()).filter(Boolean))]
}

export function validateCamp(values) {
  const errors = {}
  if (!values.name?.trim()) errors.name = 'Camp name is required'
  if (!values.location?.trim()) errors.location = 'Location is required'
  if (!values.date) errors.date = 'Date is required'
  const departments = parseDepartments(values.departments || '')
  if (departments.length === 0) errors.departments = 'Add at least one department'
  else if (new Set(departments.map((d) => d.toLowerCase())).size !== departments.length) {
    errors.departments = 'Department names must be unique'
  }
  return errors
}

export function validateAuth(values, mode) {
  const errors = {}
  if (mode === 'register' && !values.name?.trim()) errors.name = 'Name is required'
  if (!/^\S+@\S+\.\S+$/.test(values.email || '')) errors.email = 'Enter a valid email'
  if (!values.password) errors.password = 'Password is required'
  else if (mode === 'register' && (values.password.length < 8 || !/\d/.test(values.password))) {
    errors.password = 'At least 8 characters, including a number'
  }
  return errors
}
