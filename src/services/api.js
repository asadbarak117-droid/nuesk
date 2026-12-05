const API_URL = import.meta.env.VITE_API_URL || ''
let accessToken = null
let unauthorizedHandler = () => {}

export const apiConfigured = Boolean(API_URL)
export const getToken = () => accessToken
export const setToken = token => { accessToken = token || null }
export const setUnauthorizedHandler = handler => { unauthorizedHandler = handler }

export async function api(path, { method = 'GET', body, auth = true } = {}) {
  const response = await fetch(`${API_URL}/api${path}`, {
    method,
    headers: { ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}), ...(auth && accessToken ? { Authorization: `Bearer ${accessToken}` } : {}) },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  })
  const data = await response.json().catch(() => ({}))
  if (response.status === 401 && auth) { accessToken = null; unauthorizedHandler() }
  if (!response.ok) throw new Error(data.error || `Request failed (${response.status})`)
  return data
}
