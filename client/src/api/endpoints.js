import api from './client'

// Each function returns the `data` payload from the { success, data, meta } envelope.
const unwrap = (res) => res.data.data

export const authApi = {
  login: (body) => api.post('/auth/login', body).then(unwrap),
  register: (body) => api.post('/auth/register', body).then(unwrap),
  me: () => api.get('/auth/me').then(unwrap),
}

export const campApi = {
  list: () => api.get('/camps').then(unwrap),
  get: (id) => api.get(`/camps/${id}`).then(unwrap),
  create: (body) => api.post('/camps', body).then(unwrap),
  update: (id, body) => api.patch(`/camps/${id}`, body).then(unwrap),
  remove: (id) => api.delete(`/camps/${id}`),
  stats: (id) => api.get(`/camps/${id}/stats`).then(unwrap),
}

export const patientApi = {
  list: (campId, params) =>
    api.get(`/camps/${campId}/patients`, { params }).then((res) => res.data),
  register: (campId, body) => api.post(`/camps/${campId}/patients`, body).then(unwrap),
  updateStatus: (id, status) => api.patch(`/patients/${id}/status`, { status }).then(unwrap),
  callNext: (campId, department) =>
    api.post(`/camps/${campId}/queue/call-next`, { department }).then(unwrap),
}
