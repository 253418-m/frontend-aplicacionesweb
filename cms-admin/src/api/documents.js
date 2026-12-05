import { apiRequest } from './http'

const documentPath = (id) => `/api/v1/documents/${encodeURIComponent(id)}`

export async function getDocuments({ status, content_type, site_key, title } = {}) {
  const query = new URLSearchParams()
  if (status) query.set('status', status)
  if (content_type) query.set('content_type', content_type)
  if (site_key) query.set('site_key', site_key)
  if (title) query.set('title', title)
  const response = await apiRequest(`/api/v1/documents${query.size ? `?${query}` : ''}`)
  if (!Array.isArray(response?.items)) throw new Error('Respuesta de Documents inválida.')
  return response.items
}

export const getDocument = (id) => apiRequest(documentPath(id))
export const getFeaturedCandidates = (project = false) =>
  apiRequest('/api/v1/documents/featured-candidates' + (project ? '?project=true' : ''))
export const createDocument = (payload) => apiRequest('/api/v1/documents', { method: 'POST', body: payload, idempotent: true })
export const updateDocument = (id, payload, { idempotent = false, revision } = {}) => apiRequest(documentPath(id), {
  method: 'PUT', body: payload, idempotent, ifMatch: revision ? `"${revision}"` : undefined,
})
export const publishDocument = (id, body) => apiRequest(`${documentPath(id)}/publish`, { method: 'POST', body, idempotent: true })
export const archiveDocument = (id) => apiRequest(`${documentPath(id)}/archive`, { method: 'POST', idempotent: true })
export const deleteDocument = (id) => apiRequest(documentPath(id), { method: 'DELETE' })
export const submitReview = (id) => apiRequest(`${documentPath(id)}/submit-review`, { method: 'POST', idempotent: true })
export const getPreviewTicket = (id) => apiRequest(`${documentPath(id)}/live-preview-ticket`, { method: 'POST' })
