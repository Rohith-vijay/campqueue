import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import RegisterPatientForm from './RegisterPatientForm'
import { patientApi } from '../api/endpoints'

vi.mock('../api/endpoints', () => ({
  patientApi: { register: vi.fn() },
}))

const camp = { _id: 'c1', status: 'active', departments: ['General Medicine', 'Eye'] }

describe('RegisterPatientForm', () => {
  beforeEach(() => vi.clearAllMocks())

  it('shows validation errors and does not call the API for an empty form', async () => {
    render(<RegisterPatientForm camp={camp} />)
    await userEvent.click(screen.getByRole('button', { name: /register/i }))

    expect(screen.getByText('Name is required')).toBeInTheDocument()
    expect(screen.getByText('Age is required')).toBeInTheDocument()
    expect(patientApi.register).not.toHaveBeenCalled()
  })

  it('submits valid data and shows the issued token', async () => {
    patientApi.register.mockResolvedValue({ name: 'Lakshmi', department: 'Eye', tokenNumber: 7 })
    const onRegistered = vi.fn()
    render(<RegisterPatientForm camp={camp} onRegistered={onRegistered} />)

    await userEvent.type(screen.getByLabelText('Patient name'), 'Lakshmi')
    await userEvent.type(screen.getByLabelText('Age'), '62')
    await userEvent.selectOptions(screen.getByLabelText('Gender'), 'female')
    await userEvent.selectOptions(screen.getByLabelText('Department'), 'Eye')
    await userEvent.click(screen.getByRole('button', { name: /register/i }))

    expect(patientApi.register).toHaveBeenCalledWith('c1', expect.objectContaining({ name: 'Lakshmi', age: 62, department: 'Eye' }))
    expect(await screen.findByText('E-7')).toBeInTheDocument()
    expect(onRegistered).toHaveBeenCalled()
    expect(screen.getByLabelText('Patient name')).toHaveValue('') // form resets for the next patient
  })

  it('shows the server error message when registration fails', async () => {
    patientApi.register.mockRejectedValue({
      response: { data: { error: { message: 'This camp is completed. New registrations are closed.' } } },
    })
    render(<RegisterPatientForm camp={camp} />)
    await userEvent.type(screen.getByLabelText('Patient name'), 'Ravi')
    await userEvent.type(screen.getByLabelText('Age'), '40')
    await userEvent.selectOptions(screen.getByLabelText('Gender'), 'male')
    await userEvent.click(screen.getByRole('button', { name: /register/i }))

    expect(await screen.findByRole('alert')).toHaveTextContent('registrations are closed')
  })

  it('hides the form for a completed camp', () => {
    render(<RegisterPatientForm camp={{ ...camp, status: 'completed' }} />)
    expect(screen.queryByRole('form')).not.toBeInTheDocument()
    expect(screen.getByText(/Registrations are closed/)).toBeInTheDocument()
  })
})
