import { parseDepartments, validateAuth, validateCamp, validatePatient } from './validation'
import { tokenLabel } from './format'

describe('validatePatient', () => {
  const valid = { name: 'Ravi', age: '40', gender: 'male', phone: '', department: 'Eye', symptoms: '' }

  it('accepts a valid patient with no phone', () => {
    expect(validatePatient(valid, ['Eye'])).toEqual({})
  })

  it('flags each invalid field', () => {
    const errors = validatePatient({ name: ' ', age: '130', gender: '', phone: '12345', department: '' }, ['Eye'])
    expect(Object.keys(errors).sort()).toEqual(['age', 'department', 'gender', 'name', 'phone'])
  })

  it('rejects non-integer ages and unknown departments', () => {
    expect(validatePatient({ ...valid, age: '4.5' }, ['Eye']).age).toBeDefined()
    expect(validatePatient({ ...valid, department: 'Ortho' }, ['Eye']).department).toBeDefined()
  })
})

describe('validateCamp / parseDepartments', () => {
  it('trims, drops blanks and de-duplicates departments', () => {
    expect(parseDepartments(' Eye, Dental ,, Eye ')).toEqual(['Eye', 'Dental'])
  })

  it('catches case-insensitive duplicate departments', () => {
    const errors = validateCamp({ name: 'C', location: 'L', date: '2026-12-20', departments: 'Eye, eye' })
    expect(errors.departments).toMatch(/unique/)
  })
})

describe('validateAuth', () => {
  it('only enforces password strength on register', () => {
    expect(validateAuth({ email: 'a@b.co', password: 'x' }, 'login')).toEqual({})
    expect(validateAuth({ name: 'A', email: 'a@b.co', password: 'short' }, 'register').password).toBeDefined()
  })
})

describe('tokenLabel', () => {
  it('builds a short department code', () => {
    expect(tokenLabel('General Medicine', 4)).toBe('GM-4')
    expect(tokenLabel('Eye', 12)).toBe('E-12')
  })
})
