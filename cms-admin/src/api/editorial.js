import { apiRequest } from './http'

export async function getProjects() {
  return (await apiRequest('/api/v1/projects')).items
}

export const getOperation = (id, signal) => apiRequest(`/api/v1/operations/${encodeURIComponent(id)}`, { signal })
export const retryOperation = (id) => apiRequest(`/api/v1/operations/${encodeURIComponent(id)}/retry`, { method: 'POST' })
export async function getOperations(site, documentId) {
  const params = new URLSearchParams()
  if (site) params.set('site_key', site)
  if (documentId) {
    params.set('document_id', documentId)
    params.set('limit', '1')
  }
  return (await apiRequest('/api/v1/operations' + (params.size ? '?' + params : ''))).items
}
