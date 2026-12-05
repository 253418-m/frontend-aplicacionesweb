import { apiRequest } from './http'

export function getMedia({ project, q, before }) {
  const params = new URLSearchParams()
  if (project) params.set('site_key', project)
  if (q) params.set('q', q)
  if (before) params.set('before', before)
  return apiRequest('/api/v1/media?' + params)
}

export function uploadMedia(file, project) {
  const params = new URLSearchParams({ site_key: project, name: file.name })
  return apiRequest('/api/v1/media?' + params, { method: 'POST', rawBody: file })
}

export function readMedia(id, signal) {
  return apiRequest('/api/v1/media/' + id + '/file', { asBlob: true, signal })
}

export function retireMedia(id) {
  return apiRequest('/api/v1/media/' + id, { method: 'DELETE' })
}
