import { clearToken, getToken } from './session'

let unauthorizedHandler = null

export class ApiError extends Error {
  constructor(status, retryAfter = null) {
    super('La solicitud al CMS no se completó.')
    this.name = 'ApiError'
    this.status = status
    this.retryAfter = retryAfter
    this.retryable = status === 0 || status === 408 || status === 429 || status >= 500
      || (status === 409 && retryAfter !== null)
  }
}

export function setUnauthorizedHandler(handler) {
  unauthorizedHandler = handler
  return () => {
    if (unauthorizedHandler === handler) unauthorizedHandler = null
  }
}

const INTENTIONS = 'cms_pending_intentions'

function pending() {
  try { return JSON.parse(sessionStorage.getItem(INTENTIONS)) || {} } catch { return {} }
}

async function reserveIntention(method, path, serialized, ttl) {
  const data = new TextEncoder().encode(JSON.stringify([method, path, serialized ?? null]))
  const hash = await crypto.subtle.digest('SHA-256', data)
  const fingerprint = Array.from(new Uint8Array(hash), (byte) => byte.toString(16).padStart(2, '0')).join('')
  const now = Date.now()
  const entries = Object.fromEntries(Object.entries(pending()).filter(([, value]) => value.expires > now))
  const key = entries[fingerprint]?.key || crypto.randomUUID()
  entries[fingerprint] = { key, expires: entries[fingerprint]?.expires || now + ttl }
  sessionStorage.setItem(INTENTIONS, JSON.stringify(entries))
  return { fingerprint, key }
}

function finishIntention(intention) {
  if (!intention) return
  const entries = pending()
  if (entries[intention.fingerprint]?.key === intention.key) {
    delete entries[intention.fingerprint]
    sessionStorage.setItem(INTENTIONS, JSON.stringify(entries))
  }
}

export async function apiRequest(path, {
  method = 'GET', body, authenticated = true, idempotent = false, ifMatch, rawBody, asBlob, signal,
} = {}) {
  const baseUrl = import.meta.env.VITE_API_BASE_URL?.replace(/\/+$/, '')
  if (!baseUrl) throw new ApiError(0)

  const headers = {}
  if (ifMatch) headers['If-Match'] = ifMatch
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  if (rawBody !== undefined) headers['Content-Type'] = 'application/octet-stream'
  let token
  if (authenticated) {
    token = getToken()
    if (!token) throw new ApiError(401)
    headers.Authorization = `Bearer ${token}`
  }

  const serialized = body === undefined ? undefined : JSON.stringify(body)
  const intention = idempotent ? await reserveIntention(method, path, JSON.stringify([serialized, ifMatch]),
    path.endsWith('/submit-review') ? 3_600_000 : 86_400_000) : null
  if (intention) headers['Idempotency-Key'] = intention.key
  let response
  try {
    response = await fetch(`${baseUrl}${path}`, {
      method,
      headers,
      ...(signal ? { signal } : {}),
      ...(rawBody !== undefined ? { body: rawBody } : serialized !== undefined ? { body: serialized } : {}),
    })
  } catch {
    throw new ApiError(0)
  }

  if (response.status === 401 && authenticated && getToken() === token) {
    clearToken()
    unauthorizedHandler?.()
  }
  if (!response.ok) {
    const failure = new ApiError(response.status, response.headers?.get('Retry-After') ?? null)
    if (!failure.retryable) finishIntention(intention)
    throw failure
  }
  if (response.status === 204) return null
  if (asBlob) {
    if (response.headers.get('Content-Type') !== 'image/webp') throw new ApiError(0)
    return response.blob()
  }
  try {
    const data = await response.json()
    finishIntention(intention)
    return data
  } catch {
    throw new ApiError(0)
  }
}
