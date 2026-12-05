import { apiRequest } from './http'

export async function getTemplates({ target_type } = {}) {
  const query = new URLSearchParams()
  if (target_type) query.set('target_type', target_type)
  const response = await apiRequest(`/api/v1/templates${query.size ? `?${query}` : ''}`)
  if (!Array.isArray(response?.items)) throw new Error('Respuesta de Templates inválida.')
  return response.items
}

const templatePath = (id) => `/api/v1/templates/${encodeURIComponent(id)}`

export async function getTemplate(id) {
  return apiRequest(templatePath(id))
}

export const createTemplate = (payload) => apiRequest('/api/v1/templates', { method: 'POST', body: payload, idempotent: true })
export const updateTemplate = (id, payload) => apiRequest(templatePath(id), { method: 'PUT', body: payload })
export const deleteTemplate = (id, fallback) => apiRequest(
  templatePath(id) + (fallback ? `?fallback_template_id=${encodeURIComponent(fallback)}` : ''), { method: 'DELETE' })
