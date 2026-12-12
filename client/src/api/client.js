import axios from 'axios'

export const TOKEN_KEY = 'campqueue_token'

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  timeout: 10000,
})

api.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY)
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

// Listeners (the AuthContext) get told when the server rejects our session.
const unauthorizedListeners = new Set()
export function onUnauthorized(fn) {
  unauthorizedListeners.add(fn)
  return () => unauthorizedListeners.delete(fn)
}

api.interceptors.response.use(
  (res) => res,
  (error) => {
    const isAuthCall = error.config?.url?.startsWith('/auth/login')
    if (error.response?.status === 401 && !isAuthCall) {
      unauthorizedListeners.forEach((fn) => fn())
    }
    return Promise.reject(error)
  },
)

/** Turns any axios error into a message a volunteer can understand. */
export function getErrorMessage(error) {
  if (error?.response?.data?.error?.message) return error.response.data.error.message
  if (error?.code === 'ECONNABORTED') return 'The server took too long to respond. Try again.'
  if (error?.request && !error.response) return 'Cannot reach the server. Check your connection.'
  return error?.message || 'Something went wrong'
}

/** Field-level errors from a 400 response, as { fieldName: message }. */
export function getFieldErrors(error) {
  const details = error?.response?.data?.error?.details || []
  return Object.fromEntries(details.map((d) => [d.field, d.message]))
}

export default api
